-- Reforço de segurança (revisão de 2026-12-16).
-- 1) Cliente logado: no máximo 3 pedidos em aberto e 10 pedidos por hora, para que
--    ninguém "compre" o estoque inteiro e trave a loja por 48 h.
-- 2) CPF/CNPJ validado pelos dígitos verificadores também no banco (antes só no app;
--    quem chamava a API direto gravava qualquer número).
-- 3) clientes.email sempre igual ao e-mail do login (antes o próprio cliente podia trocar).
-- Nenhuma tabela nova; nenhuma permissão nova para anon/authenticated.

-- ---------------------------------------------------------------------------
-- 1) Validação de CPF/CNPJ no banco
-- ---------------------------------------------------------------------------
create or replace function public.documento_valido(p_doc text)
returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  d     text := p_doc;
  soma  int;
  r     int;
  i     int;
  pesos int[];
begin
  if d is null or d !~ '^([0-9]{11}|[0-9]{14})$' or d ~ '^(.)\1+$' then
    return false;
  end if;

  if length(d) = 11 then
    -- CPF
    soma := 0;
    for i in 1..9 loop soma := soma + substr(d, i, 1)::int * (11 - i); end loop;
    r := (soma * 10) % 11; if r = 10 then r := 0; end if;
    if r <> substr(d, 10, 1)::int then return false; end if;
    soma := 0;
    for i in 1..10 loop soma := soma + substr(d, i, 1)::int * (12 - i); end loop;
    r := (soma * 10) % 11; if r = 10 then r := 0; end if;
    return r = substr(d, 11, 1)::int;
  end if;

  -- CNPJ
  pesos := array[5,4,3,2,9,8,7,6,5,4,3,2];
  soma := 0;
  for i in 1..12 loop soma := soma + substr(d, i, 1)::int * pesos[i]; end loop;
  r := soma % 11; r := case when r < 2 then 0 else 11 - r end;
  if r <> substr(d, 13, 1)::int then return false; end if;
  pesos := array[6,5,4,3,2,9,8,7,6,5,4,3,2];
  soma := 0;
  for i in 1..13 loop soma := soma + substr(d, i, 1)::int * pesos[i]; end loop;
  r := soma % 11; r := case when r < 2 then 0 else 11 - r end;
  return r = substr(d, 14, 1)::int;
end $$;

revoke execute on function public.documento_valido(text) from public;
grant execute on function public.documento_valido(text) to anon, authenticated, service_role;

-- NOT VALID: vale para toda linha nova ou alterada, sem barrar a migration se já houver
-- algum documento antigo inválido no banco. Para conferir os antigos depois:
--   select id, documento from public.clientes where not public.documento_valido(documento);
alter table public.clientes
  add constraint clientes_documento_valido check (public.documento_valido(documento)) not valid;
alter table public.pedidos
  add constraint pedidos_contato_documento_valido
  check (contato_documento is null or public.documento_valido(contato_documento)) not valid;

-- ---------------------------------------------------------------------------
-- 2) clientes.email sempre vem do login (auth.users), nunca do formulário
-- ---------------------------------------------------------------------------
create or replace function public.tg_clientes_email_do_login()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  select u.email into v_email from auth.users u where u.id = new.id;
  if v_email is not null then
    new.email := v_email;
  end if;
  return new;
end $$;

revoke execute on function public.tg_clientes_email_do_login() from public, anon, authenticated;

create trigger clientes_email_do_login
  before insert or update on public.clientes
  for each row execute function public.tg_clientes_email_do_login();

-- ---------------------------------------------------------------------------
-- 3) criar_pedido com limites por cliente (o resto é igual à versão anterior)
-- ---------------------------------------------------------------------------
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
  if jsonb_array_length(p_itens) > 50 then
    raise exception 'itens demais no pedido' using errcode = 'P0001';
  end if;

  -- Um pedido por vez para o mesmo cliente: sem isso, dois pedidos simultâneos
  -- passariam juntos pela contagem abaixo.
  perform pg_advisory_xact_lock(hashtextextended('r7-pedido:' || v_cliente::text, 0));

  if (select count(*) from public.pedidos p
       where p.cliente_id = v_cliente and p.status = 'aguardando_pagamento') >= 3 then
    raise exception 'você já tem 3 pedidos aguardando pagamento; finalize ou cancele um antes de fazer outro'
      using errcode = 'P0001';
  end if;
  if (select count(*) from public.pedidos p
       where p.cliente_id = v_cliente and p.criado_em > now() - interval '1 hour') >= 10 then
    raise exception 'muitos pedidos em pouco tempo; tente de novo mais tarde' using errcode = 'P0001';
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
-- "create or replace" mantém o GRANT já aplicado (execute só para authenticated).

create index if not exists pedidos_cliente_status_idx on public.pedidos (cliente_id, status) where cliente_id is not null;
