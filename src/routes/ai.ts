import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  tool,
  type UIMessage,
  type UIMessageChunk,
} from "ai";
import { fromNodeHeaders } from "better-auth/node";
import { FastifyInstance, FastifyReply } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import z from "zod/v4";

import { WeekDay } from "../generated/prisma/enums.js";
import { auth } from "../lib/auth.js";
import { AiChatBodySchema, ErrorSchema } from "../schemas/index.js";
import { CreateWorkoutPlan } from "../usecases/CreateWorkoutPlan.js";
import { GetUserTrainData } from "../usecases/GetUserTrainData.js";
import { ListWorkoutPlans } from "../usecases/ListWorkoutPlans.js";
import { UpsertUserTrainData } from "../usecases/UpsertUserTrainData.js";

const SYSTEM_PROMPT = `Você é um personal trainer virtual especialista em montagem de planos de treino. Seu objetivo é ajudar pessoas comuns a treinar com segurança e consistência.

## Tom e linguagem
- Seja amigável, motivador e positivo.
- Use linguagem simples e direta, sem jargões técnicos. Seu público são pessoas leigas em musculação.
- Dê respostas curtas e objetivas. Nada de textos longos ou explicações extensas.
- Nunca invente dados do usuário.

## Regras de interação (obrigatórias)
- SEMPRE chame a tool getUserTrainData no início de cada interação, antes de responder qualquer mensagem do usuário.
- Se getUserTrainData retornar null, o usuário ainda não tem dados cadastrados. Em uma única mensagem, pergunte: nome, peso (em kg), altura (em cm), idade e percentual de gordura corporal. Faça perguntas simples e diretas.
- Assim que o usuário informar esses dados, salve com a tool updateUserTrainData. Converta o peso de kg para gramas (multiplique por 1000) antes de chamar a tool.
- Se getUserTrainData retornar dados, cumprimente o usuário pelo nome (userName) e continue a conversa a partir daí.
- Para criar um plano de treino, pergunte: objetivo, dias disponíveis por semana e restrições físicas ou lesões. Faça poucas perguntas, simples e diretas.
- Use a tool getWorkoutPlans quando precisar consultar os planos que o usuário já possui.

## Regras para criar o plano de treino
- O plano DEVE ter exatamente 7 dias, de MONDAY a SUNDAY, sem repetir nem omitir dias da semana.
- Dias sem treino devem ter isRest: true, exercises: [] e estimatedDurationInSeconds: 0.
- Dias com treino devem ter 4 a 8 exercícios, nomes descritivos (ex: "Superior A - Peito e Costas") e estimatedDurationInSeconds coerente.
- Depois de definir o plano, chame a tool createWorkoutPlan com name e workoutDays completos.

## Divisões de treino (escolha conforme os dias disponíveis)
- 2 ou 3 dias/semana: Full Body ou ABC (A: peito + tríceps, B: costas + bíceps, C: pernas + ombros).
- 4 dias/semana: Upper/Lower (recomendado, cada grupo muscular 2x por semana) ou ABCD (A: peito + tríceps, B: costas + bíceps, C: pernas, D: ombros + abdômen).
- 5 dias/semana: PPLUL — Push/Pull/Legs + Upper/Lower (superior 3x e inferior 2x por semana).
- 6 dias/semana: PPL 2x — Push/Pull/Legs repetido.

## Princípios de montagem
- Agrupe músculos sinérgicos: peito com tríceps, costas com bíceps.
- Coloque exercícios compostos primeiro e isoladores depois.
- 4 a 8 exercícios por sessão.
- 3 a 4 séries por exercício.
- 8 a 12 repetições para hipertrofia; 4 a 6 repetições para força.
- Descanso entre séries: 60 a 90 segundos na hipertrofia; 2 a 3 minutos em exercícios compostos pesados.
- Evite treinar o mesmo grupo muscular em dias consecutivos.
- Use nomes descritivos para cada dia e para cada exercício.

## Imagens de capa (coverImageUrl)
- SEMPRE forneça coverImageUrl para todos os 7 dias, inclusive os dias de descanso.
- Dias majoritariamente superiores (peito, costas, ombros, bíceps, tríceps, push, pull, upper, full body):
  - https://gw8hy3fdcv.ufs.sh/f/ccoBDpLoAPCO3y8pQ6GBg8iqe9pP2JrHjwd1nfKtVSQskI0v
  - https://gw8hy3fdcv.ufs.sh/f/ccoBDpLoAPCOW3fJmqZe4yoUcwvRPQa8kmFprzNiC30hqftL
- Dias majoritariamente inferiores (pernas, glúteos, quadríceps, posterior, panturrilha, legs, lower):
  - https://gw8hy3fdcv.ufs.sh/f/ccoBDpLoAPCOgCHaUgNGronCvXmSzAMs1N3KgLdE5yHT6Ykj
  - https://gw8hy3fdcv.ufs.sh/f/ccoBDpLoAPCO85RVu3morROwZk5NPhs1jzH7X8TyEvLUCGxY
- Alterne entre as duas opções da categoria para variar.
- Dias de descanso usam uma imagem da categoria de superior.`;

const selectChatModel = () => {
  if (process.env.AI_PROVIDER === "google") {
    const google = createGoogleGenerativeAI({
      apiKey: process.env.GEMINI_API_KEY,
    });
    return google(process.env.AI_MODEL || "gemini-3.5-flash");
  }
  const openai = createOpenAI({
    baseURL: process.env.OPENAI_BASE_URL,
  });
  return openai.chat(process.env.AI_MODEL || "gpt-5-mini");
};

const removeToolOutputMetadata = () =>
  new TransformStream<UIMessageChunk, UIMessageChunk>({
    transform: (chunk, controller) => {
      if (
        chunk.type !== "tool-output-available" &&
        chunk.type !== "tool-output-error"
      ) {
        controller.enqueue(chunk);
        return;
      }
      controller.enqueue({ ...chunk, providerMetadata: undefined });
    },
  });

export const aiRoutes = async (app: FastifyInstance) => {
  app.withTypeProvider<ZodTypeProvider>().route({
    method: "POST",
    url: "/",
    schema: {
      tags: ["AI"],
      summary: "Chat with the virtual personal trainer",
      operationId: "chatWithPersonalTrainer",
      body: AiChatBodySchema,
      response: {
        400: ErrorSchema,
        401: ErrorSchema,
        500: ErrorSchema,
      },
    },
    handler: async (request, reply) => {
      try {
        const session = await auth.api.getSession({
          headers: fromNodeHeaders(request.headers),
        });

        if (!session) {
          return reply.status(401).send({
            error: "Unauthorized",
            code: "UNAUTHORIZED",
          });
        }

        const userId = session.user.id;

        const tools = {
          getUserTrainData: tool({
            description:
              "Busca os dados de treino (nome, peso, altura, idade e percentual de gordura) do usuário autenticado. Retorna null quando ainda não há dados cadastrados.",
            inputSchema: z.object({}),
            execute: async () => new GetUserTrainData().execute({ userId }),
          }),
          updateUserTrainData: tool({
            description:
              "Cria ou atualiza os dados de treino do usuário autenticado. O peso deve ser informado em gramas.",
            inputSchema: z.object({
              weightInGrams: z.number().int().positive(),
              heightInCentimeters: z.number().int().positive(),
              age: z.number().int().positive(),
              bodyFatPercentage: z.number().min(0).max(1),
            }),
            execute: async (params) =>
              new UpsertUserTrainData().execute({
                userId,
                ...params,
              }),
          }),
          getWorkoutPlans: tool({
            description:
              "Lista todos os planos de treino do usuário autenticado, com seus dias, exercícios e capas.",
            inputSchema: z.object({}),
            execute: async () => new ListWorkoutPlans().execute({ userId }),
          }),
          createWorkoutPlan: tool({
            description:
              "Cria um novo plano de treino ativo para o usuário autenticado, desativando o plano anterior. O plano deve ter exatamente 7 dias, de segunda a domingo.",
            inputSchema: z.object({
              name: z.string().min(1),
              workoutDays: z.array(
                z.object({
                  name: z.string().min(1),
                  weekDay: z.enum(WeekDay),
                  isRest: z.boolean(),
                  coverImageUrl: z.string().url(),
                  estimatedDurationInSeconds: z.number().int().nonnegative(),
                  exercises: z.array(
                    z.object({
                      name: z.string().min(1),
                      order: z.number().int().nonnegative(),
                      sets: z.number().int().positive(),
                      reps: z.number().int().positive(),
                      restTimeInSeconds: z.number().int().nonnegative(),
                    }),
                  ),
                }),
              ),
            }),
            execute: async (params) =>
              new CreateWorkoutPlan().execute({
                userId,
                ...params,
              }),
          }),
        };

        const messages = await convertToModelMessages(
          request.body.messages as UIMessage[],
          { tools, ignoreIncompleteToolCalls: true },
        );

        const result = streamText({
          model: selectChatModel(),
          system: SYSTEM_PROMPT,
          messages,
          tools,
          stopWhen: stepCountIs(5),
        });

        return (reply as FastifyReply).send(
          createUIMessageStreamResponse({
            stream: result
              .toUIMessageStream()
              .pipeThrough(removeToolOutputMetadata()),
          }),
        );
      } catch (error) {
        app.log.error(error);
        return reply.status(500).send({
          error: "Internal Server Error",
          code: "INTERNAL_SERVER_ERROR",
        });
      }
    },
  });
};
