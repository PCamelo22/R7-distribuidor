# R7 Distribuidor

Loja de eletrônicos com **varejo e atacado** (preço por faixa de quantidade), painel administrativo e pagamento plugável.

**Stack:** Next.js 16 (App Router) · Supabase (Postgres, Auth, Storage) · Tailwind 4 · TypeScript.

## Rodar no seu computador

Pré-requisitos: **Node 20+** e **Docker Desktop** aberto.

```bash
npm install
npx supabase start          # sobe Postgres + login + storage locais e aplica migrations + seed
cp .env.example .env.local  # preencha com os valores de `npx supabase status`
npm run dev                 # http://localhost:3000
```

Em `npx supabase status`: `API URL` → `NEXT_PUBLIC_SUPABASE_URL`, `Publishable key` → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `Secret key` → `SUPABASE_SECRET_KEY`.

### Virar administrador

1. Crie sua conta em http://localhost:3000/entrar.
2. Rode no banco (Studio em http://127.0.0.1:54323 → SQL Editor, ou `psql postgresql://postgres:postgres@127.0.0.1:54322/postgres`):

```sql
insert into admins (user_id, papel)
select id, 'dono' from auth.users where email = 'seu@email.com';   -- ou 'editor'
```

3. Acesse http://localhost:3000/admin.

### Comandos úteis

| Comando | O que faz |
|---|---|
| `npm run db:reset` | Recria o banco do zero (migrations + seed). Apaga tudo. |
| `npx supabase migration new nome` | Cria uma nova migration em `supabase/migrations/` |
| `npx supabase stop` | Desliga o Supabase local |

## Estrutura

```
supabase/
  migrations/
    ..._schema.sql   tabelas (catálogo, promoções, home, clientes, pedidos, pagamentos)
    ..._regras.sql   views de preço, criar_pedido, webhook, RLS, bucket de mídias
    ..._admin.sql    funções do painel (salvar produto + faixas numa transação)
    ..._grants_explicitos.sql  GRANTs por papel (produção não libera acesso automático)
    ..._dados_base.sql         departamentos, categorias e seções da home (sem produtos)
  seed.sql           SÓ LOCAL: catálogo da demo (26 produtos, marcas e preços fictícios)
src/
  app/(loja)/        loja: home, departamento, busca, produto, carrinho, checkout, pedido, conta
  app/admin/         painel: resumo, produtos (+ imagens/vídeos), promoções, página inicial, pedidos
  app/api/pagamentos/webhook/[provedor]   endpoint que o gateway chama
  lib/payments/      contrato PaymentProvider + MockProvider + serviço de pagamento
  lib/supabase/      clientes do Supabase (navegador, servidor, service role)
```

## Regras de negócio (onde estão)

- **Preço**: tabela `produto_precos`, uma linha por faixa. `qtd_min = 1` é o varejo. A faixa aplicada é a maior `qtd_min <= quantidade` (`preco_item`).
- **Promoção**: `promocoes` (período) + `promocao_itens` (% ou preço fixo). Vale só no varejo, a não ser que `aplica_atacado` esteja marcado. Duas promoções no mesmo item: vale o menor preço. O preço vigente sai da view `v_preco_vigente`.
- **Pedido**: `criar_pedido()` roda tudo numa transação: soma itens repetidos, baixa estoque de forma atômica (falha se faltar), congela nome e preço em `pedido_itens`. O navegador nunca manda preço.
- **Estoque**: baixa na criação do pedido; volta em `cancelar_pedido()` (cancelamento ou Pix/boleto expirado).
- **Home**: `banners` + `home_secoes`. Seção *manual* (admin escolhe os SKUs) ou *automática* (`promocao_ativa`, `novidades`, `mais_vendidos`).
- **Segurança**: RLS em todas as tabelas. Catálogo é público para leitura; escrita só para quem está em `admins`. Cliente só vê os próprios pedidos. Webhook usa a chave secreta no servidor.

## Pagamento

### Modo atual: WhatsApp (`PAYMENT_PROVIDER=whatsapp`)

Enquanto a API do banco está em stand-by, o checkout fecha pelo WhatsApp:

1. O cliente confirma o pedido no site. `criar_pedido()` grava o pedido, congela os preços e **reserva o estoque**.
2. A tela do pedido mostra o botão **Enviar pedido no WhatsApp**, que abre `wa.me/WHATSAPP_NUMERO` com a mensagem padrão:
   saudação pelo horário de Brasília, "R7 Distribuidor! Gostaria de fechar meu pedido R7-000123:", itens com valores e o total no fim.
3. O pagamento é combinado na conversa. No painel (`/admin/pedidos`), o admin clica **Confirmar pagamento** (pedido vira "Pago") ou **Cancelar** (estoque volta).

Variáveis: `PAYMENT_PROVIDER=whatsapp` e `WHATSAPP_NUMERO` (DDI+DDD+número, só dígitos).

### Gateway (stand-by)

O sistema conversa só com a interface `PaymentProvider` (`src/lib/payments/types.ts`):

```ts
criarCobranca(input)            // Pix, boleto ou cartão → id no gateway, copia-e-cola, URL do boleto
consultar(provedorId)           // status atual
interpretarWebhook(headers, body) // valida assinatura e traduz o evento
```

Hoje está ligado o **MockProvider** (`PAYMENT_PROVIDER=mock`): Pix e boleto ficam pendentes e a tela do pedido tem botões "Simular pagamento aprovado/expiração", que disparam um webhook assinado de verdade. Cartão aprova na hora (valores terminados em ,13 são recusados, para testar).

**Para plugar um gateway real** (Mercado Pago, Pagar.me, Stripe):
1. Criar `src/lib/payments/<gateway>.ts` implementando `PaymentProvider`.
2. Registrar em `src/lib/payments/index.ts` e trocar `PAYMENT_PROVIDER`.
3. Cadastrar no painel do gateway a URL `https://SEU_DOMINIO/api/pagamentos/webhook/<gateway>`.
4. Para cartão, usar o SDK do gateway no navegador para gerar o token (o número do cartão nunca passa pelo nosso servidor).

Webhooks são idempotentes (`pagamento_eventos` com chave única `(provedor, evento_id)`): o mesmo aviso duas vezes não processa duas vezes, e um evento que falhou é reprocessado no reenvio.

## Banco de produção (Supabase do R7, projeto `hwgerynglzmnknutavgw`)

Regras:
- Toda mudança é uma migration nova (`npx supabase migration new <nome>`). Nunca editar migration já aplicada.
- Tabela nova precisa de RLS, policies e GRANT explícito.
- Sempre `db push --dry-run` antes, revisar, e só então `db push`.
- Nunca `--include-seed` nem `db reset --linked`. Nada de alterar tabela pelo painel.

```bash
npx supabase login
npx supabase link --project-ref hwgerynglzmnknutavgw
npx supabase db push --dry-run     # revisar a lista de migrations
npx supabase db push
```

Os produtos de produção são cadastrados pelo painel `/admin`.

## Deploy na Vercel

1. Em vercel.com/new, importar este repositório.
2. Variáveis de ambiente (Supabase > Project Settings > API Keys / Data API):
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`,
   `PAYMENT_PROVIDER=mock`, `PAYMENT_WEBHOOK_SECRET` (texto aleatório longo), `NEXT_PUBLIC_SITE_URL` (URL da Vercel).
3. No Supabase > Authentication > URL Configuration, colocar a URL da Vercel em *Site URL*.
4. Criar o primeiro admin com o SQL da seção "Virar administrador" (SQL Editor do Supabase).

### Compra sem cadastro (modo WhatsApp)
Com `PAYMENT_PROVIDER=whatsapp`, o `/checkout` aceita visitante: só nome + WhatsApp (CPF/CNPJ opcional).
- O pedido do visitante **não reserva estoque**. A baixa acontece quando o admin clica em "Confirmar pagamento". Se faltar estoque nessa hora, a confirmação é recusada e nada muda.
- A página do pedido só abre com o token do link (`/pedido/R7-000123?t=...`).
- Limites: 3 pedidos abertos por WhatsApp e 5 pedidos por IP por hora.
- Cliente logado continua igual (reserva na criação, 48 h).

## Segurança

- **Banco**: RLS em todas as tabelas; pedido, pagamento e estoque só mudam por funções `security definer` com checagem de papel. CPF/CNPJ validado pelos dígitos também no banco (`documento_valido`). Cliente logado: no máximo 3 pedidos aguardando pagamento e 10 por hora. `clientes.email` sempre vem do login.
- **Navegador**: CSP com nonce por request (`src/proxy.ts` + `src/lib/seguranca.ts`), `frame-ancestors 'none'`/`X-Frame-Options: DENY`, HSTS, `nosniff`, `Permissions-Policy`. Se adicionar um serviço externo (script, API, iframe), inclua o domínio em `montarCsp`.
- **Checkout sem cadastro**: Cloudflare Turnstile (`NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`) + limites por WhatsApp e por IP no banco.
- **Webhook**: só o provedor ativo (`PAYMENT_PROVIDER`) responde; o resto dá 404. Assinatura HMAC obrigatória.
- **Supabase (painel, produção)**: senha mínima 8 com letras e números, confirmação de e-mail ligada.
