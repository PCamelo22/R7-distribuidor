-- Dados de referência necessários para o sistema funcionar: departamentos, categorias e seções da home.
-- Produtos, preços, promoções e banners NÃO entram aqui: são cadastrados pelo painel.
-- (Para desenvolvimento local, supabase/seed.sql carrega o catálogo da demo.)

insert into public.departamentos (slug,nome,descricao,ordem) values ('cel','Celulares e relógios','Smartphones e smartwatches',0);
insert into public.departamentos (slug,nome,descricao,ordem) values ('aud','Áudio','Fones, headsets e caixas de som',1);
insert into public.departamentos (slug,nome,descricao,ordem) values ('ene','Cabos e carregadores','Cabos, fontes e power banks',2);
insert into public.departamentos (slug,nome,descricao,ordem) values ('div','Diversos','Informática, games, câmeras e térmicos',3);
insert into public.categorias (departamento_id,slug,nome,ordem) select id,'smart','Smartphones',0 from public.departamentos where slug='cel';
insert into public.categorias (departamento_id,slug,nome,ordem) select id,'relog','Smartwatches',1 from public.departamentos where slug='cel';
insert into public.categorias (departamento_id,slug,nome,ordem) select id,'fones','Fones',2 from public.departamentos where slug='aud';
insert into public.categorias (departamento_id,slug,nome,ordem) select id,'caixas','Caixas de som',3 from public.departamentos where slug='aud';
insert into public.categorias (departamento_id,slug,nome,ordem) select id,'cabos','Cabos',4 from public.departamentos where slug='ene';
insert into public.categorias (departamento_id,slug,nome,ordem) select id,'fontes','Carregadores',5 from public.departamentos where slug='ene';
insert into public.categorias (departamento_id,slug,nome,ordem) select id,'pbank','Power banks',6 from public.departamentos where slug='ene';
insert into public.categorias (departamento_id,slug,nome,ordem) select id,'info','Informática',7 from public.departamentos where slug='div';
insert into public.categorias (departamento_id,slug,nome,ordem) select id,'games','Games',8 from public.departamentos where slug='div';
insert into public.categorias (departamento_id,slug,nome,ordem) select id,'cams','Câmeras',9 from public.departamentos where slug='div';
insert into public.categorias (departamento_id,slug,nome,ordem) select id,'term','Copos e garrafas',10 from public.departamentos where slug='div';
insert into public.home_secoes (titulo,modo,regra,limite,ordem) values ('Ofertas da semana','auto','promocao_ativa',12,1),('Lançamentos','manual',null,12,2),('Mais vendidos','auto','mais_vendidos',12,3),('Novidades no catálogo','auto','novidades',8,4);
