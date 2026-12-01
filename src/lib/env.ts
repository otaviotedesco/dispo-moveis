import "dotenv/config";

import z from "zod/v4";

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  DATABASE_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(1),
  BETTER_AUTH_URL: z.url(),
  WEB_APP_BASE_URL: z.url().default("http://localhost:3001"),
  GOOGLE_CLIENT_ID: z.string().default(""),
  GOOGLE_CLIENT_SECRET: z.string().default(""),
});

export const env = envSchema.parse(process.env);

const hasRealValue = (value: string) =>
  value.length > 0 && !/^(seu-|troque-|placeholder|your-)/i.test(value);

export const isGoogleOAuthConfigured =
  hasRealValue(env.GOOGLE_CLIENT_ID) && hasRealValue(env.GOOGLE_CLIENT_SECRET);
