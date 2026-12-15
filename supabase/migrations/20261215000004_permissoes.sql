-- RECONSTRUÍDA em 2026-12-15. Esta migration foi aplicada no banco de produção (hwgerynglzmnknutavgw)
-- fora do repositório, e o SQL original não foi guardado (schema_migrations.statements = NULL).
-- O conteúdo abaixo é o que sobra do estado atual do banco depois das migrations 0001 a 0003:
-- os GRANTs de tabela para anon e authenticated. Já está aplicada lá; existe aqui para a pasta
-- bater com o histórico remoto. Não editar.

grant usage on schema public to anon, authenticated;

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

-- Dados do cliente e pedidos: só logado (as policies limitam ao próprio registro ou ao admin)
grant select, insert, update on public.clientes to authenticated;
grant select, insert, update, delete on public.enderecos to authenticated;
grant select on public.admins to authenticated;
grant select, update on public.pedidos to authenticated;
grant select on public.pedido_itens, public.pagamentos to authenticated;
-- pagamento_eventos: nenhum acesso para anon/authenticated
