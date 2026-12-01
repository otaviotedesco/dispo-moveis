# FIT.AI — como rodar (API + front-end)

Este README é igual nos dois repositórios do bootcamp (os comandos partem da pasta que contém os dois):

- `bootcamp-treinos-api` — API Fastify + Prisma + better-auth
- `bootcamp-treinos-frontend` — front-end Next.js 16

## Portas usadas (diferentes do roteiro)

Nesta máquina, as portas padrão do roteiro estão ocupadas por outro projeto (`app-esplanada`), que deve continuar rodando como está. Por isso o FIT.AI usa portas secundárias:

| Serviço | Roteiro | **Usada aqui** | Onde está configurado |
|---|---|---|---|
| Front-end (Next.js) | 3000 | **3001** | `bootcamp-treinos-frontend/package.json` (`next dev -p 3001` / `next start -p 3001`) e `NEXT_PUBLIC_BASE_URL` no `.env` do front |
| PostgreSQL (Docker) | 5433 | **5434** | `bootcamp-treinos-api/docker-compose.yml` e `DATABASE_URL` no `.env` da API |
| API (Fastify) | 8080 | **8080** (sem mudança) | `PORT` no `.env` da API e `NEXT_PUBLIC_API_URL` no `.env` do front |

Consequências na configuração:

- A API libera CORS e `trustedOrigins` do better-auth para `WEB_APP_BASE_URL=http://localhost:3001`.
- O login com Google volta para `http://localhost:3001` (`callbackURL = NEXT_PUBLIC_BASE_URL`).
- O OAuth do Google continua apontando para a API na 8080:
  - Authorized JavaScript origins: `http://localhost:8080`
  - Authorized redirect URI: `http://localhost:8080/api/auth/callback/google`

Se um dia o `app-esplanada` for desligado e você quiser voltar às portas do roteiro, altere os quatro pontos da tabela (front 3000, banco 5433) e reinicie API e front.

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
| `OPENAI_API_KEY` | chave da OpenAI para o chat (ou troque para Gemini, passo 15 do roteiro) |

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

Enquanto o chat não tiver chave de IA, dá para liberar as telas de um usuário já cadastrado com:

```powershell
cd bootcamp-treinos-api
pnpm exec tsx scripts/seed-test-user.ts email@do.usuario
```

O script grava dados de treino e cria um plano de 7 dias com uma sessão concluída ontem.

## Status

O que está pronto e o que falta, comparado com o checklist do roteiro, está em `STATUS.md` (repositório do front).
