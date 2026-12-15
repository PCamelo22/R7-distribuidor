-- R7 Distribuidor - regras de negócio, views, RLS e storage

-- =====================================================================
-- PERMISSÕES
-- =====================================================================
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- =====================================================================
-- PREÇO: a regra mora no banco, nunca no navegador
-- =====================================================================
-- Preço final de cada faixa, com a melhor promoção vigente aplicada.
create or replace view public.v_preco_vigente with (security_invoker = true) as
select pp.produto_id,
       pp.qtd_min,
       pp.preco as preco_tabela,
       coalesce(pi.preco_promo, pp.preco) as preco_final,
       pi.promocao_id,
       pi.fim as promocao_fim
from public.produto_precos pp
left join lateral (
  select i.promocao_id,
         p.fim,
         least(pp.preco, coalesce(i.preco_fixo, round(pp.preco * (1 - i.desconto_pct / 100), 2))) as preco_promo
  from public.promocao_itens i
  join public.promocoes p on p.id = i.promocao_id
  where i.produto_id = pp.produto_id
    and p.ativo and now() >= p.inicio and now() < p.fim
    and (pp.qtd_min = 1 or i.aplica_atacado)
  order by preco_promo
  limit 1
) pi on true;

-- Vitrine: uma linha por produto ativo, pronta para o card.
create or replace view public.v_produtos_loja with (security_invoker = true) as
select p.id, p.sku, p.slug, p.nome, p.descricao, p.specs, p.qtd_caixa, p.estoque,
       p.criado_em, c.slug as categoria_slug, c.nome as categoria_nome,
       d.slug as departamento_slug, m.nome as marca,
       capa.storage_path as capa_path, capa.url_externa as capa_url,
       varejo.preco_tabela as varejo_tabela,
       varejo.preco_final  as varejo_final,
       varejo.promocao_id  as promocao_id,
       varejo.promocao_fim as promocao_fim,
       atac.menor_preco    as atacado_desde,
       faixas.faixas
from public.produtos p
join public.categorias c on c.id = p.categoria_id
join public.departamentos d on d.id = c.departamento_id
left join public.marcas m on m.id = p.marca_id
left join lateral (
  select storage_path, url_externa from public.produto_midias
  where produto_id = p.id and tipo = 'imagem' order by ordem, id limit 1
) capa on true
left join public.v_preco_vigente varejo on varejo.produto_id = p.id and varejo.qtd_min = 1
left join lateral (
  select min(preco_final) as menor_preco from public.v_preco_vigente
  where produto_id = p.id and qtd_min > 1
) atac on true
left join lateral (
  select jsonb_agg(jsonb_build_object('qtd_min', qtd_min, 'preco_tabela', preco_tabela,
                                      'preco_final', preco_final) order by qtd_min) as faixas
  from public.v_preco_vigente where produto_id = p.id
) faixas on true
where p.status = 'ativo';

-- Preço de 1 item para uma quantidade: maior faixa com qtd_min <= quantidade.
create or replace function public.preco_item(p_produto_id bigint, p_quantidade int)
returns table (qtd_min int, preco_tabela numeric, preco_final numeric, promocao_id bigint)
language sql stable set search_path = '' as $$
  select v.qtd_min, v.preco_tabela, v.preco_final, v.promocao_id
  from public.v_preco_vigente v
  where v.produto_id = p_produto_id and v.qtd_min <= p_quantidade
  order by v.qtd_min desc
  limit 1;
$$;

-- =====================================================================
-- HOME
-- =====================================================================
create or replace function public.home_secao_produtos(p_secao_id smallint)
returns setof public.v_produtos_loja
language plpgsql stable set search_path = '' as $$
declare s public.home_secoes;
begin
  select * into s from public.home_secoes where id = p_secao_id and ativo;
  if not found then return; end if;

  if s.modo = 'manual' then
    return query
      select v.* from public.home_secao_itens i
      join public.v_produtos_loja v on v.id = i.produto_id
      where i.secao_id = s.id order by i.ordem, v.nome limit s.limite;
  elsif s.regra = 'promocao_ativa' then
    return query
      select v.* from public.v_produtos_loja v
      where v.promocao_id is not null order by v.promocao_fim, v.nome limit s.limite;
  elsif s.regra = 'novidades' then
    return query
      select v.* from public.v_produtos_loja v order by v.criado_em desc limit s.limite;
  elsif s.regra = 'mais_vendidos' then
    return query
      select v.* from public.v_produtos_loja v
      left join (select it.produto_id, sum(it.quantidade) q
                 from public.pedido_itens it
                 join public.pedidos pe on pe.id = it.pedido_id
                 where pe.status in ('pago','separando','enviado','entregue')
                   and pe.criado_em > now() - interval '90 days'
                 group by it.produto_id) vend on vend.produto_id = v.id
      order by coalesce(vend.q, 0) desc, v.nome limit s.limite;
  end if;
end $$;

-- =====================================================================
-- PEDIDO: cria tudo numa transação, com preço e estoque validados
-- p_itens = [{"produto_id": 1, "quantidade": 10}, ...]
-- =====================================================================
create or replace function public.criar_pedido(p_itens jsonb, p_endereco_id bigint)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_cliente uuid := auth.uid();
  v_end     jsonb;
  v_pedido  bigint;
  v_sub     numeric(12,2) := 0;
  v_desc    numeric(12,2) := 0;
  it        record;
  pr        record;
  prod      public.produtos;
begin
  if v_cliente is null then raise exception 'login necessário' using errcode = '28000'; end if;
  if not exists (select 1 from public.clientes where id = v_cliente) then
    raise exception 'complete seu cadastro antes de comprar' using errcode = 'P0001';
  end if;
  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 then
    raise exception 'carrinho vazio' using errcode = 'P0001';
  end if;

  select to_jsonb(e) - 'id' - 'cliente_id' - 'principal' into v_end
  from public.enderecos e where e.id = p_endereco_id and e.cliente_id = v_cliente;
  if v_end is null then raise exception 'endereço inválido' using errcode = 'P0001'; end if;

  insert into public.pedidos (cliente_id, endereco, subtotal, desconto, total)
  values (v_cliente, v_end, 0, 0, 0) returning id into v_pedido;

  for it in
    select (x->>'produto_id')::bigint as produto_id, sum((x->>'quantidade')::int)::int as qtd
    from jsonb_array_elements(p_itens) x group by 1 order by 1   -- ordem fixa evita deadlock
  loop
    if it.qtd is null or it.qtd <= 0 then raise exception 'quantidade inválida' using errcode = 'P0001'; end if;

    -- baixa de estoque atômica: falha se não houver saldo
    update public.produtos set estoque = estoque - it.qtd
    where id = it.produto_id and status = 'ativo' and estoque >= it.qtd
    returning * into prod;
    if not found then
      raise exception 'estoque insuficiente ou produto indisponível (id %)', it.produto_id using errcode = 'P0001';
    end if;

    select * into pr from public.preco_item(it.produto_id, it.qtd);
    if pr.preco_final is null then
      raise exception 'produto % sem preço para % unidades', prod.sku, it.qtd using errcode = 'P0001';
    end if;

    insert into public.pedido_itens (pedido_id, produto_id, sku, nome, quantidade,
                                     preco_tabela, preco_unitario, faixa_qtd_min, promocao_id)
    values (v_pedido, prod.id, prod.sku, prod.nome, it.qtd,
            pr.preco_tabela, pr.preco_final, pr.qtd_min, pr.promocao_id);

    v_sub  := v_sub  + pr.preco_tabela * it.qtd;
    v_desc := v_desc + (pr.preco_tabela - pr.preco_final) * it.qtd;
  end loop;

  update public.pedidos
     set codigo = 'R7-' || lpad(v_pedido::text, 6, '0'),
         subtotal = v_sub, desconto = v_desc, total = v_sub - v_desc
   where id = v_pedido;

  return v_pedido;
end $$;

-- Devolve o estoque (cancelamento ou expiração). Só servidor/admin.
create or replace function public.cancelar_pedido(p_pedido_id bigint, p_status text default 'cancelado')
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_status not in ('cancelado','expirado') then raise exception 'status inválido'; end if;
  if auth.role() <> 'service_role' and not public.is_admin() then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  update public.pedidos set status = p_status
   where id = p_pedido_id and status = 'aguardando_pagamento';
  if not found then return; end if;            -- idempotente
  update public.produtos p set estoque = p.estoque + i.quantidade
    from public.pedido_itens i where i.pedido_id = p_pedido_id and i.produto_id = p.id;
end $$;

-- Aplica o resultado de um pagamento (chamado pelo webhook com service role).
create or replace function public.registrar_status_pagamento(p_pagamento_id bigint, p_status text)
returns void
language plpgsql security definer set search_path = '' as $$
declare pg public.pagamentos;
begin
  if auth.role() <> 'service_role' and not public.is_admin() then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  update public.pagamentos
     set status = p_status,
         pago_em = case when p_status = 'aprovado' then coalesce(pago_em, now()) else pago_em end
   where id = p_pagamento_id returning * into pg;
  if not found then raise exception 'pagamento % não encontrado', p_pagamento_id; end if;

  if p_status = 'aprovado' then
    update public.pedidos set status = 'pago'
     where id = pg.pedido_id and status = 'aguardando_pagamento';
  end if;
end $$;

revoke execute on function public.cancelar_pedido(bigint, text) from anon, public;
revoke execute on function public.registrar_status_pagamento(bigint, text) from anon, authenticated, public;
revoke execute on function public.criar_pedido(jsonb, bigint) from anon, public;
grant execute on function public.criar_pedido(jsonb, bigint) to authenticated;
grant execute on function public.cancelar_pedido(bigint, text) to authenticated, service_role;
grant execute on function public.registrar_status_pagamento(bigint, text) to service_role;

-- =====================================================================
-- RLS
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['departamentos','categorias','marcas','produtos','produto_precos',
    'produto_midias','promocoes','promocao_itens','banners','home_secoes','home_secao_itens',
    'clientes','enderecos','admins','pedidos','pedido_itens','pagamentos','pagamento_eventos']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;

  -- catálogo e home: leitura pública, escrita só admin
  foreach t in array array['departamentos','categorias','marcas','produto_precos','produto_midias',
    'promocoes','promocao_itens','banners','home_secoes','home_secao_itens']
  loop
    execute format('create policy leitura_publica on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy escrita_admin on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

create policy leitura_publica on public.produtos for select to anon, authenticated
  using (status = 'ativo' or public.is_admin());
create policy escrita_admin on public.produtos for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy proprio on public.clientes for all to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid());
create policy proprio on public.enderecos for all to authenticated
  using (cliente_id = auth.uid()) with check (cliente_id = auth.uid());
create policy admin_le on public.enderecos for select to authenticated using (public.is_admin());

create policy proprio on public.admins for select to authenticated using (user_id = auth.uid());

create policy le_proprio on public.pedidos for select to authenticated
  using (cliente_id = auth.uid() or public.is_admin());
create policy admin_atualiza on public.pedidos for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy le_proprio on public.pedido_itens for select to authenticated
  using (exists (select 1 from public.pedidos p where p.id = pedido_id
                 and (p.cliente_id = auth.uid() or public.is_admin())));
create policy le_proprio on public.pagamentos for select to authenticated
  using (exists (select 1 from public.pedidos p where p.id = pedido_id
                 and (p.cliente_id = auth.uid() or public.is_admin())));
-- pagamento_eventos: sem policy = só service role

-- =====================================================================
-- STORAGE: bucket público de mídias, upload só admin
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('midias', 'midias', true, 52428800,
        array['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm'])
on conflict (id) do nothing;

create policy midias_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'midias' and public.is_admin());
create policy midias_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'midias' and public.is_admin());
create policy midias_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'midias' and public.is_admin());
