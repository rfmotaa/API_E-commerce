# API Loja de Roupas

API back-end de uma marca de roupas online: cadastro e login, catálogo, carrinho, pedidos com controle de estoque e pagamentos pela **Stripe em modo de teste**.

O objetivo é atender ao desafio técnico de Desenvolvedor Back-end Júnior: criar e consultar transações de pagamento, com persistência, integração externa, tratamento de erros e documentação. Não há front-end.

## Sumário

- [API Loja de Roupas](#api-loja-de-roupas)
  - [Sumário](#sumário)
  - [Tecnologias](#tecnologias)
  - [Arquitetura](#arquitetura)
  - [Como executar](#como-executar)
    - [Com Docker (recomendado)](#com-docker-recomendado)
    - [Local, com apenas o banco e o Redis no Docker](#local-com-apenas-o-banco-e-o-redis-no-docker)
  - [Variáveis de ambiente](#variáveis-de-ambiente)
  - [Banco de dados](#banco-de-dados)
    - [Usuários de teste](#usuários-de-teste)
  - [Integração de pagamento](#integração-de-pagamento)
    - [Fluxo](#fluxo)
    - [Estados](#estados)
    - [Cuidados da integração](#cuidados-da-integração)
    - [Como configurar a Stripe](#como-configurar-a-stripe)
  - [Swagger e como testar](#swagger-e-como-testar)
    - [Rotas](#rotas)
  - [Regras de negócio](#regras-de-negócio)
  - [Segurança](#segurança)
  - [Testes automatizados](#testes-automatizados)
  - [Limitações conhecidas](#limitações-conhecidas)
  - [Uso de inteligência artificial](#uso-de-inteligência-artificial)

## Tecnologias

| Uso | Tecnologia |
|---|---|
| Linguagem | Node.js 22 e TypeScript |
| HTTP | Express 5 |
| Banco de dados | PostgreSQL 17 com Prisma 7 |
| Sessões e limite de tentativas | Redis 7 |
| Autenticação | JWT (`jsonwebtoken`) e `bcryptjs` |
| Validação | Zod |
| Pagamentos | Stripe Checkout |
| Documentação | Swagger UI (OpenAPI 3) |
| Logs e cabeçalhos | Pino e Helmet |
| Testes | `node:test` |
| Containers | Docker e Docker Compose |

## Arquitetura

Camadas com dependência em um só sentido:

```
controller  →  service  →  repository  →  PostgreSQL / Redis
                  ↓
               gateway   →  Stripe
```

```
src/
  server.ts        sobe a aplicação
  app.ts           middlewares e rotas
  controller/      rotas HTTP: validam a entrada e chamam o service
  service/         regras de negócio e transações
  repository/      uma classe "Operations" por tabela, mais as conexões
  gateway/         único ponto que fala com a Stripe
  schemas/         validação com Zod
  middlewares/     autenticação, autorização e tratamento de erros
  errors/          erro da aplicação, sem conhecimento de HTTP
  docs/            especificação OpenAPI
database/          script.sql: esquema e dados de teste
prisma/            models usados pelo client
tests/             testes automatizados
```

Decisões principais:

- As classes de repository têm métodos estáticos que recebem o contexto do Prisma como parâmetro. Assim, o service pode juntar operações de várias tabelas em uma única transação.
- `PrismaClient` e Redis têm uma instância única.
- Os erros são lançados como `AppError`. Somente o `errorHandler` os converte em status HTTP.

## Como executar

Pré-requisitos: Docker com Docker Compose. Para execução local ou testes, também Node.js 22.

```bash
git clone https://github.com/rfmotaa/Desafio_GTM.git
cd Desafio_GTM
cp .env.example .env
```

Ajuste o `.env` (veja a [tabela abaixo](#variáveis-de-ambiente)). A API sobe sem as chaves da Stripe, mas a criação de pagamentos responde 503.

### Com Docker (recomendado)

```bash
docker compose up --build
```

- API: `http://localhost:3000`
- Swagger UI: `http://localhost:3000/docs`

Para usar outra porta, altere `PORT` **e** `APP_URL` no `.env`. As portas 5432 e 6379 também precisam estar livres.

Depois de alterar o `.env`, rode `docker compose up -d` para recriar o container da API.

### Local, com apenas o banco e o Redis no Docker

```bash
npm install
npm run db:generate
docker compose up -d db redis
npm run dev
```

## Variáveis de ambiente

| Variável | Obrigatória | Descrição |
|---|---|---|
| `NODE_ENV` | não | ambiente |
| `PORT` | não | porta da API (padrão 3000) |
| `LOG_LEVEL` | não | nível do log de requisições (padrão `info`) |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | sim | usadas pelo container do PostgreSQL |
| `DATABASE_URL` | sim | conexão para execução local; no Compose é montada automaticamente |
| `REDIS_URL` | sim | idem |
| `JWT_SECRET` | sim | segredo do JWT; use um valor longo e aleatório, por exemplo `openssl rand -hex 32` |
| `STRIPE_SECRET_KEY` | para pagar | chave **de teste** (`rk_test_` ou `sk_test_`); chaves de produção são recusadas |
| `STRIPE_WEBHOOK_SECRET` | para o webhook | segredo `whsec_...` |
| `APP_URL` | não | endereço público da API, usado no retorno do checkout |

## Banco de dados

O `database/script.sql` cria as tabelas e insere os dados de teste. O Compose o executa automaticamente **na primeira subida**, com o volume vazio.

Para recriar o banco (apaga os dados):

```bash
docker compose down -v
docker compose up --build
```

O esquema é definido pelo `script.sql`, inclusive as restrições `CHECK` e o índice parcial. Ao alterá-lo, recrie o banco, rode `npm run db:pull`, revise o `schema.prisma` e rode `npm run db:generate`.

Tabelas: `users`, `categories`, `products`, `product_variants`, `cart_items`, `orders`, `order_items` e `payments`. Valores monetários são inteiros em centavos.

### Usuários de teste

| E-mail | Senha | Papel |
|---|---|---|
| `cliente@loja.test` | `Cliente@123` | cliente |
| `admin@loja.test` | `Admin@123` | administrador |

Há uma variação sem estoque (`CAM-OVE-PRE-G`) e uma com uma única unidade (`CAL-JEA-AZU-42`), para testar os erros. Essas credenciais são apenas para ambiente local.

## Integração de pagamento

**Gateway: Stripe (Checkout Sessions), em modo de teste.**

O enunciado indica Juntos Se Faz ou Pagsmile. A obtenção do token de teste do Juntos Se Faz pedia um pagamento, e a orientação recebida por e-mail foi usar a Stripe.

### Fluxo

1. O cliente fecha o pedido (`POST /orders`), que nasce `PENDING_PAYMENT`.
2. `POST /orders/{id}/payments` grava o pagamento como `PENDING`, cria a sessão na Stripe e devolve a `checkoutUrl`.
3. O cliente paga na página da Stripe.
4. A Stripe chama `POST /webhooks/stripe`.
5. A API confere a assinatura e o valor, marca o pagamento `APPROVED` e o pedido `PAID`.
6. O cliente consulta o resultado em `GET /payments/{id}`.

### Estados

| Pagamento | Quando |
|---|---|
| `PENDING` | sessão aberta |
| `APPROVED` | confirmado pelo webhook |
| `EXPIRED` | sessão vencida (31 minutos) |
| `CANCELLED` | pedido cancelado, ou outro pagamento do pedido aprovado |
| `FAILED` | erro ao criar a sessão ou falha de um meio assíncrono |

Pedido: `PENDING_PAYMENT` → `PAID` ou `CANCELLED`.

Um cartão recusado não encerra a sessão: o cliente pode tentar outro na mesma página.

### Cuidados da integração

- Há **um só pagamento pendente por pedido**, garantido por índice único no banco.
- O pagamento é gravado antes da chamada à Stripe, que fica fora de transação e usa chave de idempotência.
- O webhook é **idempotente**: eventos repetidos não alteram o resultado.
- Erros do gateway respondem **502**, e o pagamento fica `FAILED`, permitindo nova tentativa. As chamadas têm timeout.
- Cancelar um pedido cancela o pagamento pendente e expira a sessão.

### Como configurar a Stripe

1. Crie uma conta gratuita em [stripe.com](https://stripe.com) e use uma [sandbox](https://docs.stripe.com/sandboxes).
2. Crie uma chave restrita de teste com permissão de **escrita em Checkout Sessions** e coloque em `STRIPE_SECRET_KEY`.
3. Instale o [Stripe CLI](https://docs.stripe.com/stripe-cli), autentique e deixe o encaminhamento rodando (use a porta da sua API):

   ```bash
   stripe login
   stripe switch   # se o CLI estiver em modo live, selecione a sandbox
   stripe listen \
     --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired \
     --forward-to localhost:3000/webhooks/stripe
   ```

4. Copie o `whsec_...` exibido para `STRIPE_WEBHOOK_SECRET` e recrie a API (`docker compose up -d`).
5. Pague com o cartão de teste `4242 4242 4242 4242`, validade futura e qualquer CVC.

Sem o `stripe listen`, o pagamento é feito na Stripe, mas continua `PENDING` na API.

## Swagger e como testar

Swagger UI: **`http://localhost:3000/docs`**. Ele documenta todas as rotas, com parâmetros, schemas, exemplos e códigos de status.

Roteiro:

1. `POST /auth/login` com o cliente de teste.
2. Copie o `token` e informe no botão **Authorize**.
3. `GET /products` e depois `GET /products/{id}`, para obter o `id` de uma variação.
4. `POST /cart/items`.
5. `POST /orders`.
6. `POST /orders/{id}/payments`.
7. Abra a `checkoutUrl` e pague.
8. `GET /payments/{id}`: o status deve ser `APPROVED`.

O webhook não é testável pelo Swagger, porque exige a assinatura da Stripe.

### Rotas

| Rota | Acesso |
|---|---|
| `POST /auth/register`, `POST /auth/login` | público |
| `POST /auth/logout`, `GET /auth/me` | autenticado |
| `GET /products`, `GET /products/{id}` | público |
| `POST /products`, `PATCH /products/{id}`, `POST /products/{id}/variants` | administrador |
| `GET /cart`, `POST /cart/items`, `PATCH` e `DELETE /cart/items/{id}` | autenticado |
| `POST /orders`, `GET /orders`, `GET /orders/{id}`, `POST /orders/{id}/cancel` | autenticado |
| `POST /orders/{id}/payments`, `GET /payments`, `GET /payments/{id}` | autenticado |
| `POST /webhooks/stripe` | Stripe (assinatura) |
| `GET /checkout/success`, `GET /checkout/cancel` | público |

As listas aceitam `page` e `limit`. Pedidos e pagamentos também filtram por `status`.

Formato de erro:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Dados inválidos", "details": [] } }
```

## Regras de negócio

- Todo cadastro cria um cliente. O administrador vem do `script.sql`.
- Produtos não são apagados, apenas desativados, para preservar pedidos antigos.
- O carrinho não reserva estoque. Itens indisponíveis aparecem com `available: false` e não entram no total.
- Cada item do carrinho aceita no máximo 99 unidades.
- Fechar o pedido é uma transação: valida o carrinho, baixa o estoque de forma condicional, congela os preços e esvazia o carrinho. Isso evita vender a mesma peça duas vezes e criar pedidos duplicados.
- Apenas pedidos pendentes podem ser cancelados, e o estoque é devolvido.
- Cada cliente acessa somente os próprios dados; recursos de outro usuário respondem 404.

## Segurança

- Senhas com bcrypt.
- JWT (HS256) válido por 1 hora, ligado a uma sessão no Redis: o logout invalida o token imediatamente.
- Limite de 5 tentativas de login em 15 minutos, por IP e e-mail.
- Login com mensagem única para e-mail inexistente e senha errada.
- Validação de toda entrada com Zod; campos extras, como `role`, são descartados.
- Helmet, limite de tamanho do corpo e remoção do header `Authorization` dos logs.
- Assinatura obrigatória no webhook.
- Credenciais somente em variáveis de ambiente; o `.env` não é versionado.

## Testes automatizados

```bash
npm install
npm run db:generate
npm test
```

Não precisam de banco, Redis nem chaves. Cobrem:

- conversão de erros em respostas HTTP, sem vazar detalhes internos;
- autorização por papel;
- atualização parcial de produto;
- assinatura do webhook (válida, adulterada e com segredo errado);
- recusa de chave Stripe ausente ou de produção;
- correspondência entre as rotas registradas e o Swagger.

Os fluxos com banco (autenticação, carrinho, pedidos, concorrência e eventos de pagamento) foram verificados por roteiros executados durante o desenvolvimento, que **não fazem parte da suíte automatizada**.

Checagem de tipos: `npx tsc -p tsconfig.json`.

## Limitações conhecidas

- Se um pagamento for confirmado depois do cancelamento do pedido, ele é registrado como `APPROVED`, o pedido continua cancelado e o log pede estorno manual. Não há rota de estorno.
- Pedidos pendentes não expiram sozinhos, então o estoque fica baixado até o cancelamento.
- O limite de login não impede testar muitos e-mails diferentes a partir do mesmo IP.
- O pedido congela o preço, mas exibe o nome atual do produto.
- Duas inclusões simultâneas do mesmo item no carrinho podem se sobrepor; o estoque é garantido no fechamento do pedido.
- Pagamento validado em sandbox somente com cartão. Pix depende de estar habilitado na conta Stripe.
- `npm audit` aponta alertas em uma dependência transitiva do Prisma; a correção automática exigiria voltar à versão 6.
- Não há deploy hospedado.

## Uso de inteligência artificial

**Ferramenta:** Claude Code (Anthropic), usado como assistente no terminal durante algumas partes do desenvolvimento.

**Como foi conduzido:** sendo um catalisador em implementações após apresentação de ideias e contexto, tudo foi arquitetado e definido por mim, utilizei a ferramenta para ajudar com configurações, ler/gerar documentação e trechos repetitivos de código. Todo código feito por IA foi revisado.

**Como foi revisado, validado e testado:**

- revisão por etapas, com um commit por contexto;
- checagem de tipos em modo estrito;
- testes automatizados;
- verificação dos fluxos pela IA, em containers temporários com PostgreSQL e Redis reais, incluindo cenários de erro e de concorrência;
- nos eventos de pagamento, webhooks assinados localmente e chamadas à Stripe substituídas;
- validação final em uma sandbox real da Stripe, feita pela IA: 50 verificações das rotas, pagamento aprovado, cartão recusado seguido de nova tentativa, confirmação pelo webhook e retorno do checkout.
