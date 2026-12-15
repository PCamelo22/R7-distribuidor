-- R7 Distribuidor - schema principal (Postgres / Supabase)
create extension if not exists citext with schema extensions;

-- =====================================================================
-- CATÁLOGO
-- =====================================================================
create table public.departamentos (
  id     smallint generated always as identity primary key,
  slug   text unique not null,
  nome   text not null,
  descricao text,
  ordem  smallint not null default 0,
  ativo  boolean not null default true
);

create table public.categorias (
  id              smallint generated always as identity primary key,
  departamento_id smallint not null references public.departamentos(id),
  slug            text unique not null,
  nome            text not null,
  ordem           smallint not null default 0,
  ativo           boolean not null default true
);
create index on public.categorias (departamento_id);

create table public.marcas (
  id   smallint generated always as identity primary key,
  nome text unique not null
);

create table public.produtos (
  id            bigint generated always as identity primary key,
  sku           text unique not null,
  categoria_id  smallint not null references public.categorias(id),
  marca_id      smallint references public.marcas(id),
  nome          text not null,
  slug          text unique not null,
  descricao     text,
  specs         jsonb not null default '[]'::jsonb check (jsonb_typeof(specs) = 'array'),
  qtd_caixa     int not null default 1 check (qtd_caixa > 0),
  estoque       int not null default 0 check (estoque >= 0),
  peso_g        int check (peso_g > 0),
  status        text not null default 'rascunho' check (status in ('rascunho','ativo','inativo')),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index on public.produtos (categoria_id) where status = 'ativo';
create index on public.produtos (marca_id);
create index on public.produtos (criado_em desc) where status = 'ativo';

-- Varejo = faixa com qtd_min = 1. Atacado = demais faixas.
create table public.produto_precos (
  produto_id bigint not null references public.produtos(id) on delete cascade,
  qtd_min    int not null check (qtd_min >= 1),
  preco      numeric(12,2) not null check (preco > 0),
  primary key (produto_id, qtd_min)
);

create table public.produto_midias (
  id           bigint generated always as identity primary key,
  produto_id   bigint not null references public.produtos(id) on delete cascade,
  tipo         text not null check (tipo in ('imagem','video')),
  storage_path text,
  url_externa  text,
  alt          text,
  ordem        smallint not null default 0,
  criado_em    timestamptz not null default now(),
  check (storage_path is not null or url_externa is not null)
);
create index on public.produto_midias (produto_id, ordem);

-- =====================================================================
-- PROMOÇÕES
-- =====================================================================
create table public.promocoes (
  id     bigint generated always as identity primary key,
  nome   text not null,
  inicio timestamptz not null,
  fim    timestamptz not null,
  ativo  boolean not null default true,
  check (fim > inicio)
);

create table public.promocao_itens (
  promocao_id    bigint not null references public.promocoes(id) on delete cascade,
  produto_id     bigint not null references public.produtos(id) on delete cascade,
  desconto_pct   numeric(5,2) check (desconto_pct > 0 and desconto_pct < 100),
  preco_fixo     numeric(12,2) check (preco_fixo > 0),
  aplica_atacado boolean not null default false,
  primary key (promocao_id, produto_id),
  check ((desconto_pct is null) <> (preco_fixo is null))
);
create index on public.promocao_itens (produto_id);

-- =====================================================================
-- PÁGINA INICIAL
-- =====================================================================
create table public.banners (
  id             bigint generated always as identity primary key,
  titulo         text,
  subtitulo      text,
  imagem_desktop text,          -- storage path; sem imagem, o banner usa só texto
  imagem_mobile  text,
  link           text,
  inicio         timestamptz,
  fim            timestamptz,
  ordem          smallint not null default 0,
  ativo          boolean not null default true,
  check (titulo is not null or imagem_desktop is not null)
);

create table public.home_secoes (
  id     smallint generated always as identity primary key,
  titulo text not null,
  modo   text not null default 'manual' check (modo in ('manual','auto')),
  regra  text check (regra in ('promocao_ativa','mais_vendidos','novidades')),
  limite smallint not null default 12 check (limite between 1 and 48),
  ordem  smallint not null default 0,
  ativo  boolean not null default true,
  check ((modo = 'auto') = (regra is not null))
);

create table public.home_secao_itens (
  secao_id   smallint not null references public.home_secoes(id) on delete cascade,
  produto_id bigint not null references public.produtos(id) on delete cascade,
  ordem      smallint not null default 0,
  primary key (secao_id, produto_id)
);

-- =====================================================================
-- CLIENTES E ADMINS
-- =====================================================================
create table public.clientes (
  id            uuid primary key references auth.users(id) on delete cascade,
  tipo_pessoa   char(2) not null check (tipo_pessoa in ('PF','PJ')),
  documento     text unique not null check (documento ~ '^[0-9]+$'),
  nome          text not null,
  nome_fantasia text,
  ie            text,
  email         extensions.citext not null,
  telefone      text,
  criado_em     timestamptz not null default now(),
  check ((tipo_pessoa = 'PF' and length(documento) = 11)
      or (tipo_pessoa = 'PJ' and length(documento) = 14))
);

create table public.enderecos (
  id          bigint generated always as identity primary key,
  cliente_id  uuid not null references public.clientes(id) on delete cascade,
  cep         char(8) not null check (cep ~ '^[0-9]{8}$'),
  logradouro  text not null,
  numero      text not null,
  complemento text,
  bairro      text not null,
  cidade      text not null,
  uf          char(2) not null,
  principal   boolean not null default false
);
create index on public.enderecos (cliente_id);

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  papel   text not null default 'editor' check (papel in ('dono','editor'))
);

-- =====================================================================
-- PEDIDOS E PAGAMENTOS
-- =====================================================================
create table public.pedidos (
  id         bigint generated always as identity primary key,
  codigo     text unique,
  cliente_id uuid not null references public.clientes(id),
  endereco   jsonb not null,
  status     text not null default 'aguardando_pagamento'
             check (status in ('aguardando_pagamento','pago','separando','enviado',
                               'entregue','cancelado','expirado')),
  subtotal   numeric(12,2) not null,
  desconto   numeric(12,2) not null default 0,
  frete      numeric(12,2) not null default 0,
  total      numeric(12,2) not null,
  criado_em  timestamptz not null default now(),
  check (total = subtotal - desconto + frete)
);
create index on public.pedidos (cliente_id, criado_em desc);
create index on public.pedidos (status);

create table public.pedido_itens (
  pedido_id      bigint not null references public.pedidos(id) on delete cascade,
  produto_id     bigint not null references public.produtos(id),
  sku            text not null,
  nome           text not null,
  quantidade     int not null check (quantidade > 0),
  preco_tabela   numeric(12,2) not null,
  preco_unitario numeric(12,2) not null,
  faixa_qtd_min  int not null,
  promocao_id    bigint references public.promocoes(id),
  primary key (pedido_id, produto_id)
);
create index on public.pedido_itens (produto_id);

create table public.pagamentos (
  id             bigint generated always as identity primary key,
  pedido_id      bigint not null references public.pedidos(id),
  provedor       text not null,
  metodo         text not null check (metodo in ('pix','boleto','cartao')),
  provedor_id    text,
  status         text not null default 'pendente'
                 check (status in ('pendente','aprovado','recusado','expirado','estornado')),
  valor          numeric(12,2) not null check (valor > 0),
  parcelas       smallint not null default 1 check (parcelas between 1 and 12),
  pix_copia_cola text,
  boleto_url     text,
  checkout_url   text,
  expira_em      timestamptz,
  pago_em        timestamptz,
  criado_em      timestamptz not null default now(),
  unique (provedor, provedor_id)
);
create index on public.pagamentos (pedido_id);

create table public.pagamento_eventos (
  id            bigint generated always as identity primary key,
  provedor      text not null,
  evento_id     text not null,
  payload       jsonb not null,
  processado_em timestamptz,
  erro          text,
  recebido_em   timestamptz not null default now(),
  unique (provedor, evento_id)
);

-- =====================================================================
-- TRIGGERS
-- =====================================================================
create or replace function public.tg_atualizado_em() returns trigger
language plpgsql set search_path = '' as $$
begin new.atualizado_em := now(); return new; end $$;

create trigger produtos_atualizado_em before update on public.produtos
for each row execute function public.tg_atualizado_em();

-- Só um endereço principal por cliente
create unique index enderecos_um_principal on public.enderecos (cliente_id) where principal;
