# AGENTS.md

Este arquivo orienta o opencode (opencode.ai) ao trabalhar com código neste repositório.

---

## Regras Obrigatórias

Os arquivos em `.claude/rules/` (`architecture.md`, `general.md` e `typescript.md`) definem as regras de arquitetura, código e estilo do projeto. **Todas devem ser seguidas obrigatoriamente** durante o desenvolvimento. Consulte-os antes de qualquer alteração.

**Fonte da verdade**: quando a documentação (incluindo os guias `.md` da raiz) divergir do código, valem `package.json`, `pnpm-workspace.yaml`, `.env`, `docker-compose.yml`, `prisma/` e `src/`. Os guias da raiz estão defasados (pnpm 10.30 vs 11.28.9, API 8080 vs 3000, banco 5432 vs 5433, `"Hello World"` vs `"teste"`) — não os use como referência.

---

## Visão Geral

API REST de treinos construída com **Fastify 5**, **TypeScript**, **Prisma 7** e **Better-Auth**. Executa em Node.js 24.x com pnpm 11.28.9 (ambos obrigatórios via `engine-strict` no `.npmrc`).

---

## Stack

| Camada       | Tecnologia                                                        |
| ------------ | ----------------------------------------------------------------- |
| Runtime      | Node 24, ESM (`"type": "module"`), TypeScript 5.9 strict          |
| Servidor     | Fastify 5 com `ZodTypeProvider` (validação e serialização via Zod) |
| Banco        | PostgreSQL 16-alpine, Prisma 7.4, `@prisma/adapter-pg` (pool)     |
| Autenticação | Better-Auth com email/senha, adaptador Prisma, plugin `openAPI`   |
| Documentação | Scalar em `/docs/`, Swagger JSON em `/swagger.json`               |

---

## Invariantes de Ambiente

- Node **24.x** e pnpm **11.28.9** são impostos por `engines`, `devEngines`, `engineStrict` e `.npmrc`. Um `pnpm install` comum **falha** no Node 22.
- Use **apenas pnpm**; npm e yarn não são suportados. O pnpm vem do Corepack. Se o comando `pnpm` não existir no shell, abra um novo terminal ou execute `corepack enable --install-directory "$env:LOCALAPPDATA\pnpm\bin"`.
- Esta máquina não tem nvm; o Node 24 está instalado globalmente via winget. O `.nvmrc` existe apenas como indicação de versão.
- Scripts de build nativos estão na allowlist em `pnpm-workspace.yaml`, sob `allowBuilds`. Se o install reportar builds ignorados, execute `pnpm approve-builds --all`.
- `.env` é obrigatório (copie de `.env.example`) e é gitignored.
- Use `pnpm exec <bin>` para binários do projeto; evite `npx` e instalações globais.

---

## Setup

```bash
pnpm install --frozen-lockfile        # pnpm apenas — .npmrc força engine-strict
docker compose up -d --wait           # Inicia PostgreSQL 16 (suba o Docker Desktop antes)
pnpm exec prisma migrate deploy       # Aplica as migrations existentes
pnpm exec prisma generate             # Gera Prisma Client → src/generated/prisma/
pnpm dev                              # Inicia servidor dev com tsx --watch
```

**Pré-requisito**: Node.js 24.x (`engines.node` no `package.json`).

> `pnpm install` **não** roda `prisma generate` automaticamente — execute-o após toda instalação limpa.

---

## Variáveis de Ambiente

Copie `.env.example` para `.env` na raiz do projeto. Variáveis obrigatórias:

| Variável             | Descrição                                        |
| -------------------- | ------------------------------------------------ |
| `DATABASE_URL`       | String de conexão PostgreSQL (porta **5433**)    |
| `BETTER_AUTH_SECRET` | String aleatória para o Better-Auth              |
| `BETTER_AUTH_URL`    | URL base da API (`http://localhost:3000`)        |
| `PORT`               | Porta do servidor (padrão: `3000`)               |

> **Porta do banco**: a porta no host é **5433**, não 5432 — há um PostgreSQL nativo ocupando a 5432. Mantenha `DATABASE_URL` e `docker-compose.yml` alinhados em 5433.

> **Nome do banco**: confira se o nome criado pelo `docker-compose` e o referenciado no `.env` coincidem antes de executar (já houve divergência entre `bootcamp-treinos-api` e `bootcamp-treinos-db`).

> O carregamento do `.env` acontece via `import "dotenv/config"` no `src/index.ts` e, separadamente, no `prisma.config.ts`. Scripts standalone precisam carregar o `.env` por conta própria.

---

## Comandos

| Comando                            | Descrição                                           |
| ---------------------------------- | --------------------------------------------------- |
| `pnpm install --frozen-lockfile`   | Instala dependências                                |
| `pnpm dev`                         | Servidor dev com hot-reload (tsx --watch, porta 3000) |
| `pnpm exec tsc --noEmit`           | Typecheck                                           |
| `pnpm exec eslint .`               | Lint em todos os arquivos                           |
| `pnpm exec prettier --check .`     | Verifica formatação (`--write` para corrigir)       |
| `pnpm build`                       | Compila TypeScript (`tsc`)                          |
| `pnpm start`                       | Inicia em produção (`node dist/index.js`)           |
| `pnpm exec prisma generate`        | Regenera o Prisma Client                            |
| `pnpm exec prisma migrate deploy`  | Aplica migrations existentes                        |
| `pnpm exec prisma migrate dev --name <nome>` | Cria e aplica migration + regenera o client |
| `pnpm exec prisma migrate status`  | Verifica o estado das migrations                    |

**Não há script de testes nem CI.** Valide alterações com typecheck, lint, prettier, build e smoke tests HTTP.

---

## Banco de Dados e Prisma

- Suba o Docker Desktop primeiro, depois `docker compose up -d --wait`. Container: `bootcamp-treinos-api-postgres` (PostgreSQL 16-alpine).
- O fluxo é baseado em **migrations**, não em `db push`. Após alterar `prisma/schema.prisma`, use `pnpm exec prisma migrate dev --name <nome>` — ele cria, aplica e regenera o client.
- O Prisma 7 não tem `url` no `schema.prisma`; o `prisma.config.ts` carrega o `.env` e fornece o `DATABASE_URL`. Em runtime, usa-se `@prisma/adapter-pg`.
- O client é gerado em `src/generated/prisma/` (gitignored) — **nunca edite**.
- **Mantenha `prisma/migrations/`**: é código-fonte, não artefato gerado.
- `WorkoutDay` usa o campo `updateAt` (com typo), não `updatedAt`.
- **Pare o `pnpm dev`** antes de rodar `prisma generate` ou migrations: o `tsx --watch` pode reiniciar quando arquivos em `node_modules` mudam.

---

## Estrutura de Diretórios

Arquitetura-alvo, **obrigatória para todo código novo**:

```
src/
  index.ts             — Aplicação Fastify, middlewares, registro de rotas
  routes/              — Handlers das rotas (módulos plugin do Fastify)
  usecases/            — Lógica de negócio (uma classe por caso de uso)
  schemas/             — Schemas Zod para validação e tipos OpenAPI
  lib/                 — Infraestrutura compartilhada
    db.ts                → PrismaClient (singleton com adapter pg)
    auth.ts              → Better-Auth
  errors/              — Classes de erro customizadas
  generated/prisma/    — Saída do Prisma Client (gitignored, regenerado)
prisma/
  schema.prisma        — Modelo de dados
  migrations/          — Migrations (versionadas)
```

### Estado atual do código

A estrutura acima ainda não existe por completo — ao implementar features, crie as camadas conforme a arquitetura-alvo:

- `src/index.ts` é o entrypoint e hoje concentra **todo** o setup do servidor e as rotas. Não há módulos de rota nem camada de use cases ainda.
- Rotas existentes: `GET /`, `GET /swagger.json`, Scalar em `/docs/` e o wildcard de auth `/api/auth/*`. O CRUD de treinos **não** está implementado.
- Não existe `src/lib/db.ts`. O único `PrismaClient` (com `PrismaPg`) é criado em `src/lib/auth.ts`, junto da instância do Better-Auth — exporte/reaproveite esse client (ou extraia-o para `lib/db.ts`) antes de adicionar rotas de dados.
- A auth é encaminhada pela rota Fastify bruta `/api/auth/*` para `auth.handler`. O schema OpenAPI do Better-Auth fica em `/api/auth/open-api/generate-schema`.
- O Swagger JSON está em `/swagger.json`; a UI interativa é o **Scalar** em `/docs/`. O `@fastify/swagger-ui` está instalado mas **não é usado** — não presuma que ele serve a documentação.
- `GET /` retorna `{"message":"teste"}`, não `"Hello World"`.
- A API escuta na porta **3000**. `http://localhost:3000` está hardcoded no server do Swagger, na origem do CORS e nos `trustedOrigins` do Better-Auth; mudar `PORT` exige atualizar também o `.env` (`BETTER_AUTH_URL`).
- CORS e trusted origins permitem apenas `http://localhost:3000` — use `localhost`, nunca `127.0.0.1`, ao testar pelo navegador.

---

## Convenções

### Imports (ESM)

- ESM + NodeNext: todos os imports locais **devem** usar extensão `.js`, mesmo partindo de arquivos `.ts` (ex: `from "../lib/db.js"`, `from "./lib/auth.js"`).
- A ordenação de imports é aplicada pelo `eslint-plugin-simple-import-sort` na flat config do ESLint (builtins → externos → internos). Execute `pnpm exec eslint .` antes de finalizar.
- **Sempre** prefira named exports. Evite default exports a menos que estritamente necessário.

### Zod

- **Sempre** importe de `zod/v4`: `import z from "zod/v4"`. **Nunca** use Zod v3.
- Schemas Zod em `src/schemas/` funcionam como schemas de request/response do OpenAPI via `fastify-type-provider-zod`.
- Use validadores nativos sempre que possível: `z.url()`, `z.iso.date()`, `z.iso.datetime()`, etc.
- Enums do Prisma (ex: `WeekDay`) devem ser referenciados com `z.enum(WeekDay)`, importando de `../generated/prisma/enums.js`.

### Rotas

- Siga princípios REST: `GET /recurso`, `POST /recurso`, `GET /recurso/:id/sub`, etc.
- Registre os endpoints com `app.withTypeProvider<ZodTypeProvider>()`.
- Rotas **nunca** contêm regras de negócio — apenas validação (Zod) e autenticação.
- Toda rota deve instanciar e chamar um use case.
- Erros lançados pelo use case devem ser tratados no handler da rota com try/catch.
- **Sempre** inclua `tags` e `summary` no schema da rota para a documentação Swagger/OpenAPI.

### Autenticação

- Para rotas protegidas, recupere a sessão com `auth.api.getSession({ headers: fromNodeHeaders(request.headers) })` de `better-auth/node`.
- `fromNodeHeaders` converte os headers do Fastify para o formato esperado pelo Better-Auth.

### Use Cases

- Arquivos de use case usam **PascalCase** (ex: `CreateWorkoutPlan.ts`).
- Todo use case é uma classe com um método `execute`.
- Parâmetros de entrada devem ser uma interface `InputDto` definida inline no mesmo arquivo.
- O retorno deve ser tipado com uma interface `OutputDto` definida inline no mesmo arquivo. **Nunca** retorne o model do Prisma diretamente — faça o mapeamento manual para garantir desacoplamento.
- Use cases chamam o Prisma diretamente (sem camada de repositório).
- **Nunca** capture erros no use case com try/catch. Lance exceções customizadas de `src/errors/index.ts`.

### Erros

- Erros customizados são classes em `src/errors/index.ts` que estendem `Error`.
- Exemplos existentes: `NotFoundError`, `WorkoutPlanNotActiveError`, `SessionAlreadyStartedError`.
- O handler da rota mapeia cada erro customizado para o status HTTP correspondente (ex: `NotFoundError` → 404, `SessionAlreadyStartedError` → 409).

### Nomenclatura

| Elemento          | Convenção  | Exemplo                      |
| ----------------- | ---------- | ---------------------------- |
| Arquivos          | kebab-case | `workout-plan.ts`, `auth.ts` |
| Use cases         | PascalCase | `CreateWorkoutPlan.ts`       |
| Classes           | PascalCase | `CreateWorkoutPlan`          |
| Funções/Variáveis | camelCase  | `execute`, `workoutPlanId`   |
| Interfaces        | PascalCase | `InputDto`, `OutputDto`      |
| Funções           | verbos     | `execute`, `validate`        |

### Datas

- Utilize a biblioteca `dayjs` para manipular e formatar datas.

---

## Fluxo de uma Feature

1. **Schema** (`src/schemas/index.ts`): defina schemas Zod para validação do corpo, parâmetros de rota e respostas.
2. **Erro** (`src/errors/index.ts`): crie classes de erro customizadas se necessário.
3. **Use Case** (`src/usecases/`): implemente a classe com os DTOs inline, chamando o Prisma e lançando erros.
4. **Rota** (`src/routes/`): registre o endpoint com `ZodTypeProvider`, autenticação, `tags` e `summary`, tratando os erros do use case.
5. **Validação**: rode `pnpm exec tsc --noEmit`, `pnpm exec eslint .`, `pnpm exec prettier --check .` e um smoke test HTTP contra `http://localhost:3000`.

---

## Observações

- `tsconfig.json` está com `"outDir": "./dist"` comentado — `pnpm build` / `tsc` não gera `dist/` até que seja descomentado, e `pnpm start` falhará sem isso. Verifique antes de depender do build.
- Ainda não há testes nem CI configurados.
- O diretório aninhado `bootcamp-treinos-api/` parece ser um repositório git interno — ignore-o a menos que seja rastreado intencionalmente.

### Git

- **NUNCA** faça commits sem autorização explícita do usuário. Sempre solicite permissão antes de commitar.
- Use [Conventional Commits](https://www.conventionalcommits.org/) para mensagens de commit: `feat:`, `fix:`, `docs:`, `refactor:`, etc.
