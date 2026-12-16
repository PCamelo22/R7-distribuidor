-- Expiração automática de pedidos não pagos (checkout pelo WhatsApp).
-- Pedido em "aguardando_pagamento" há mais de 48 h: vira "expirado", os pagamentos
-- pendentes viram "expirado" e o estoque reservado volta para os produtos.
-- Roda a cada 15 minutos via pg_cron. Não cria tabela nova.

create extension if not exists pg_cron;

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
    returning id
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
             group by i.produto_id) d
     where p.id = d.produto_id
    returning p.id
  )
  select count(*) into v_qtd from vencidos;
  return v_qtd;
end $$;

-- Só o agendador (postgres) e o servidor podem rodar
revoke execute on function public.expirar_pedidos_vencidos(int) from public, anon, authenticated;
grant execute on function public.expirar_pedidos_vencidos(int) to service_role;

-- Agenda (cron.schedule com o mesmo nome substitui o agendamento anterior)
select cron.schedule('r7-expirar-pedidos', '*/15 * * * *', $$select public.expirar_pedidos_vencidos(48)$$);
