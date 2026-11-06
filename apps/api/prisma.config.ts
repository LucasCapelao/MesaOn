import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Carrega o .env da raiz do monorepo, se existir (mesma regra de src/config/env.ts).
const arquivoEnv = new URL('../../.env', import.meta.url);
if (existsSync(arquivoEnv)) {
  process.loadEnvFile(arquivoEnv);
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? 'postgresql://mesaon:mesaon@localhost:5432/mesaon',
  },
});
