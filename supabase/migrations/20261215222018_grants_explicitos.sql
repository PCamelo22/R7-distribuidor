-- GRANTs explícitos. O projeto de produção não concede acesso automático às tabelas do schema public,
-- então cada papel recebe só o que precisa. O RLS (migration _regras) continua filtrando as linhas.

grant usage on schema public to anon, authenticated, service_role;

-- Catálogo e home: leitura pública; escrita de admin (a policy escrita_admin restringe)
grant select on public.departamentos, public.categorias, public.marcas, public.produtos,
                public.produto_precos, public.produto_midias, public.promocoes, public.promocao_itens,
                public.banners, public.home_secoes, public.home_secao_itens
  to anon, authenticated;
grant insert, update, delete on public.departamentos, public.categorias, public.marcas, public.produtos,
                public.produto_precos, public.produto_midias, public.promocoes, public.promocao_itens,
                public.banners, public.home_secoes, public.home_secao_itens
  to authenticated;

grant select on public.v_preco_vigente, public.v_produtos_loja to anon, authenticated;

-- Dados do cliente: só logado (a policy limita ao próprio registro)
grant select, insert, update on public.clientes to authenticated;
grant select, insert, update, delete on public.enderecos to authenticated;
grant select on public.admins to authenticated;

-- Pedidos: cliente só lê; criação via criar_pedido() (security definer); admin atualiza status
grant select, update on public.pedidos to authenticated;
grant select on public.pedido_itens, public.pagamentos to authenticated;
-- pagamento_eventos: nenhum acesso para anon/authenticated

-- Servidor (webhook e serviço de pagamento usam a chave secreta)
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Funções
revoke execute on all functions in schema public from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;
grant execute on function public.preco_item(bigint, int) to anon, authenticated, service_role;
grant execute on function public.home_secao_produtos(smallint) to anon, authenticated, service_role;
grant execute on function public.criar_pedido(jsonb, bigint) to authenticated;
grant execute on function public.cancelar_pedido(bigint, text) to authenticated, service_role;
grant execute on function public.registrar_status_pagamento(bigint, text) to service_role;
grant execute on function public.admin_salvar_produto(jsonb, jsonb) to authenticated;
grant execute on function public.admin_ordenar_midias(bigint, bigint[]) to authenticated;
grant execute on function public.tg_atualizado_em() to authenticated, service_role;
