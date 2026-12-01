// No Prisma 7 o datasource do schema.prisma nao aceita mais "url".
// A URL de conexao usada pelo Migrate (db push, migrate) vem daqui, e o
// PrismaClient em runtime usa o adapter (@prisma/adapter-pg), configurado
// em src/lib/db.ts.
import "dotenv/config";

import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: process.env.DATABASE_URL as string,
  },
});
