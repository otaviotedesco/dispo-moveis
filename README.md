# FIT.AI — como rodar (API + front-end)

Este README é igual nos dois repositórios do bootcamp (os comandos partem da pasta que contém os dois):

- `bootcamp-treinos-api` — API Fastify + Prisma + better-auth
- `bootcamp-treinos-frontend` — front-end Next.js 16

## Para quem vai avaliar

1. Pré-requisitos: Node.js 24, Docker Desktop e pnpm 11.28.9 (`corepack enable`, o pnpm certo é baixado pelo `packageManager`).
2. Clone os dois repositórios lado a lado. O repositório da API se chama `dispo-moveis`, então clone-o com o nome da pasta usada aqui:

   ```powershell
   git clone https://github.com/otaviotedesco/dispo-moveis.git bootcamp-treinos-api
   git clone https://github.com/otaviotedesco/bootcamp-treinos-frontend.git
   ```

3. Siga o passo a passo abaixo, criando os `.env` a partir dos `.env.example` com as suas próprias credenciais. Nenhum segredo real está versionado.
4. Sem credenciais do Google, deixe `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` vazios na API e `NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED=false` no front: a tela de login passa a oferecer cadastro e login por e-mail e senha.
5. O chat com IA precisa de uma chave do Gemini (gratuita no [Google AI Studio](https://aistudio.google.com/apikey)) em `GEMINI_API_KEY`.

## Portas usadas (diferentes do roteiro)

Na máquina de desenvolvimento, as portas padrão do roteiro estavam ocupadas por outro projeto. Por isso o FIT.AI usa portas secundárias:

| Serviço | Roteiro | **Usada aqui** | Onde está configurado |
|---|---|---|---|
| Front-end (Next.js) | 3000 | **3001** | `bootcamp-treinos-frontend/package.json` (`next dev -p 3001` / `next start -p 3001`) e `NEXT_PUBLIC_BASE_URL` no `.env` do front |
| PostgreSQL (Docker) | 5433 | **5434** | `bootcamp-treinos-api/docker-compose.yml` e `DATABASE_URL` no `.env` da API |
| API (Fastify) | 8080 | **8080** (sem mudança) | `PORT` no `.env` da API e `NEXT_PUBLIC_API_URL` no `.env` do front |

Consequências na configuração:

- A API libera CORS e `trustedOrigins` do better-auth para `WEB_APP_BASE_URL=http://localhost:3001`.
- O login com Google volta para `http://localhost:3001` (`callbackURL = NEXT_PUBLIC_BASE_URL`).
- Ao criar as suas credenciais OAuth (tipo "Aplicativo da Web") no Google Cloud, use a API na 8080:
  - Authorized JavaScript origins: `http://localhost:8080`
  - Authorized redirect URI: `http://localhost:8080/api/auth/callback/google`

Para voltar às portas do roteiro, altere os quatro pontos da tabela (front 3000, banco 5433) e reinicie API e front.

## Passo a passo

### 1. Banco de dados

```powershell
cd bootcamp-treinos-api
docker compose up -d
```

O container `bootcamp-treinos-api-postgres` sobe em `127.0.0.1:5434`.

### 2. API (porta 8080)

```powershell
cd bootcamp-treinos-api
copy .env.example .env   # apenas na primeira vez; depois preencha os segredos
pnpm install
pnpm exec prisma migrate deploy
pnpm dev
```

Variáveis da API (`bootcamp-treinos-api/.env`):

| Variável | Valor |
|---|---|
| `PORT` | `8080` |
| `DATABASE_URL` | `postgresql://postgres:password@localhost:5434/bootcamp-treinos-api` |
| `BETTER_AUTH_URL` | `http://localhost:8080` |
| `WEB_APP_BASE_URL` | `http://localhost:3001` |
| `BETTER_AUTH_SECRET` | segredo aleatório (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | credenciais do Google Cloud (passo 5.1 do roteiro) |
| `AI_PROVIDER` / `AI_MODEL` | `google` / `gemini-3.5-flash` (para usar OpenAI: `openai` e um modelo da OpenAI) |
| `GEMINI_API_KEY` | chave do Gemini para o chat (Google AI Studio) |
| `OPENAI_API_KEY` | só quando `AI_PROVIDER=openai` |

Verificação: `http://localhost:8080/docs` e `http://localhost:8080/swagger.json`.

### 3. Front-end (porta 3001)

```powershell
cd bootcamp-treinos-frontend
copy .env.example .env   # apenas na primeira vez
pnpm install
pnpm dev
```

Abra `http://localhost:3001`.

Variáveis do front (`bootcamp-treinos-frontend/.env`):

| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8080` |
| `NEXT_PUBLIC_BASE_URL` | `http://localhost:3001` |
| `NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED` | `true` depois de configurar o Google na API; com `false`, a tela de login mostra cadastro/login por e-mail |

## Dados de teste sem a IA

Sem chave de IA, dá para liberar as telas de um usuário já cadastrado com:

```powershell
cd bootcamp-treinos-api
pnpm exec tsx scripts/seed-test-user.ts email@do.usuario
```

O script grava dados de treino e cria um plano de 7 dias com uma sessão concluída ontem.

## Status

O que está pronto e o que falta, comparado com o checklist do roteiro, está em `STATUS.md` (repositório do front).
