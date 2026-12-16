-- Pedido sem cadastro (checkout pelo WhatsApp).
-- Visitante informa nome + WhatsApp (CPF/CNPJ opcional). O pedido dele NÃO reserva
-- estoque: a baixa acontece quando o admin confirma o pagamento. Pedido de cliente
-- logado continua reservando na criação. Nenhuma tabela nova; nenhuma policy para anon.

-- ---------------------------------------------------------------------------
-- 1) pedidos: contato do visitante, token de acesso, controle de estoque
-- ---------------------------------------------------------------------------
alter table public.pedidos
  alter column cliente_id drop not null,
  alter column endereco   drop not null,
  add column contato_nome      text check (char_length(contato_nome) between 2 and 80),
  add column contato_whatsapp  text check (contato_whatsapp ~ '^55[0-9]{10,11}$'),
  add column contato_documento text check (contato_documento ~ '^([0-9]{11}|[0-9]{14})$'),
  add column origem_ip         inet,
  add column acesso_token      uuid not null default gen_random_uuid(),
  -- true = o estoque já saiu dos produtos (cliente logado, ou visitante já confirmado)
  add column estoque_baixado   boolean not null default true,
  add constraint pedidos_cliente_ou_contato
    check (cliente_id is not null or (contato_nome is not null and contato_whatsapp is not null));

create index pedidos_visitante_whatsapp_idx on public.pedidos (contato_whatsapp, status) where cliente_id is null;
create index pedidos_visitante_ip_idx on public.pedidos (origem_ip, criado_em) where cliente_id is null;

-- ---------------------------------------------------------------------------
-- 2) Criação do pedido de visitante (só o servidor do site chama)
-- ---------------------------------------------------------------------------
create or replace function public.criar_pedido_visitante(
  p_itens jsonb, p_nome text, p_whatsapp text, p_documento text default null, p_ip inet default null)
returns table (id bigint, codigo text, acesso_token uuid)
language plpgsql security definer set search_path = '' as $$
declare
  v_tel    text := regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g');
  v_doc    text := nullif(regexp_replace(coalesce(p_documento, ''), '\D', '', 'g'), '');
  v_nome   text := btrim(coalesce(p_nome, ''));
  v_pedido bigint;
  v_sub    numeric(12,2) := 0;
  v_desc   numeric(12,2) := 0;
  it       record;
  pr       record;
  prod     public.produtos;
begin
  if char_length(v_nome) < 2 or char_length(v_nome) > 80 then
    raise exception 'informe seu nome' using errcode = 'P0001';
  end if;
  if char_length(v_tel) in (10, 11) then v_tel := '55' || v_tel; end if;
  if v_tel !~ '^55[1-9][0-9]([0-9]{8}|9[0-9]{8})$' then
    raise exception 'WhatsApp inválido: use DDD + número' using errcode = 'P0001';
  end if;
  if v_doc is not null and v_doc !~ '^([0-9]{11}|[0-9]{14})$' then
    raise exception 'CPF/CNPJ inválido' using errcode = 'P0001';
  end if;
  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 then
    raise exception 'carrinho vazio' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_itens) > 50 then
    raise exception 'itens demais no pedido' using errcode = 'P0001';
  end if;

  -- limites contra pedido em massa (o estoque não é reservado, mas a fila do admin sim)
  if (select count(*) from public.pedidos p
       where p.cliente_id is null and p.contato_whatsapp = v_tel
         and p.status = 'aguardando_pagamento') >= 3 then
    raise exception 'este WhatsApp já tem 3 pedidos em aberto; finalize-os com a R7 antes de fazer outro'
      using errcode = 'P0001';
  end if;
  if p_ip is not null and (select count(*) from public.pedidos p
       where p.cliente_id is null and p.origem_ip = p_ip
         and p.criado_em > now() - interval '1 hour') >= 5 then
    raise exception 'muitos pedidos em pouco tempo; tente de novo mais tarde' using errcode = 'P0001';
  end if;

  insert into public.pedidos (cliente_id, endereco, contato_nome, contato_whatsapp, contato_documento,
                              origem_ip, estoque_baixado, subtotal, desconto, total)
  values (null, null, v_nome, v_tel, v_doc, p_ip, false, 0, 0, 0)
  returning pedidos.id into v_pedido;

  for it in
    select (x->>'produto_id')::bigint as produto_id, sum((x->>'quantidade')::int)::int as qtd
    from jsonb_array_elements(p_itens) x group by 1 order by 1
  loop
    if it.qtd is null or it.qtd <= 0 then raise exception 'quantidade inválida' using errcode = 'P0001'; end if;

    -- confere o saldo, sem reservar
    select * into prod from public.produtos pp
     where pp.id = it.produto_id and pp.status = 'ativo' and pp.estoque >= it.qtd;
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

  return query
  update public.pedidos p
     set codigo = 'R7-' || lpad(v_pedido::text, 6, '0'),
         subtotal = v_sub, desconto = v_desc, total = v_sub - v_desc
   where p.id = v_pedido
  returning p.id, p.codigo, p.acesso_token;
end $$;

revoke execute on function public.criar_pedido_visitante(jsonb, text, text, text, inet) from public, anon, authenticated;
grant execute on function public.criar_pedido_visitante(jsonb, text, text, text, inet) to service_role;

-- ---------------------------------------------------------------------------
-- 3) Confirmação de pagamento: baixa o estoque do pedido que ainda não baixou
-- ---------------------------------------------------------------------------
create or replace function public.registrar_status_pagamento(p_pagamento_id bigint, p_status text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  pg  public.pagamentos;
  ped public.pedidos;
  it  record;
begin
  if auth.role() <> 'service_role' and not public.is_admin() then
    raise exception 'sem permissão' using errcode = '42501';
  end if;

  select * into pg from public.pagamentos where id = p_pagamento_id;
  if not found then raise exception 'pagamento % não encontrado', p_pagamento_id; end if;

  if p_status = 'aprovado' then
    select * into ped from public.pedidos where id = pg.pedido_id for update;
    if ped.status = 'aguardando_pagamento' and not ped.estoque_baixado then
      for it in
        select i.produto_id, sum(i.quantidade)::int as qtd
          from public.pedido_itens i where i.pedido_id = ped.id group by 1 order by 1
      loop
        update public.produtos set estoque = estoque - it.qtd
         where id = it.produto_id and estoque >= it.qtd;
        if not found then
          -- a transação inteira volta: pagamento e pedido ficam como estavam
          raise exception 'estoque insuficiente para confirmar o pedido % (produto id %)', ped.codigo, it.produto_id
            using errcode = 'P0001';
        end if;
      end loop;
      update public.pedidos set estoque_baixado = true where id = ped.id;
    end if;
  end if;

  update public.pagamentos
     set status = p_status,
         pago_em = case when p_status = 'aprovado' then coalesce(pago_em, now()) else pago_em end
   where id = p_pagamento_id;

  if p_status = 'aprovado' then
    update public.pedidos set status = 'pago'
     where id = pg.pedido_id and status = 'aguardando_pagamento';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4) Cancelar / expirar: só devolve o estoque que de fato saiu
-- ---------------------------------------------------------------------------
create or replace function public.cancelar_pedido(p_pedido_id bigint, p_status text default 'cancelado')
returns void
language plpgsql security definer set search_path = '' as $$
declare v_baixado boolean;
begin
  if p_status not in ('cancelado','expirado') then raise exception 'status inválido'; end if;
  if auth.role() <> 'service_role' and not public.is_admin() then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  update public.pedidos set status = p_status
   where id = p_pedido_id and status = 'aguardando_pagamento'
  returning estoque_baixado into v_baixado;
  if not found then return; end if;            -- idempotente
  if v_baixado then
    update public.produtos p set estoque = p.estoque + i.quantidade
      from public.pedido_itens i where i.pedido_id = p_pedido_id and i.produto_id = p.id;
  end if;
end $$;

create or replace function public.expirar_pedidos_vencidos(p_horas int default 48)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_qtd integer;
begin
  with vencidos as (
    update public.pedidos
       set status = 'expirado'
     where status = 'aguardando_pagamento'
       and criado_em < now() - make_interval(hours => p_horas)
    returning id, estoque_baixado
  ), pagamentos as (
    update public.pagamentos pg
       set status = 'expirado'
      from vencidos v
     where pg.pedido_id = v.id and pg.status = 'pendente'
    returning pg.id
  ), devolve as (
    update public.produtos p
       set estoque = p.estoque + d.qtd
      from (select i.produto_id, sum(i.quantidade) as qtd
              from public.pedido_itens i join vencidos v on v.id = i.pedido_id
             where v.estoque_baixado
             group by i.produto_id) d
     where p.id = d.produto_id
    returning p.id
  )
  select count(*) into v_qtd from vencidos;
  return v_qtd;
end $$;
-- "create or replace" mantém os GRANT/REVOKE já aplicados nessas três funções.
