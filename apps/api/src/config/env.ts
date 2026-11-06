import { existsSync } from 'node:fs';
import { z } from 'zod';
import { fusoValido } from '../modules/reservas/fuso';

// Carrega o .env da raiz do monorepo, se existir. Variáveis já definidas no processo têm prioridade.
const arquivoEnv = new URL('../../../../.env', import.meta.url);
if (existsSync(arquivoEnv)) {
  process.loadEnvFile(arquivoEnv);
}

const esquemaEnv = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.string().default('postgresql://mesaon:mesaon@localhost:5432/mesaon'),
    JWT_SECRET: z.string().min(1).default('troque-isto'),
    JWT_EXPIRES_IN: z.string().default('8h'),
    WEB_URL: z.string().url().default('http://localhost:5173'),
    API_PORT: z.coerce.number().int().positive().default(3333),
    TAXA_SERVICO_PERCENTUAL: z.coerce.number().min(0).max(100).default(10),
    LIMITE_ATRASO_MINUTOS: z.coerce.number().int().positive().default(20),
    /** Fuso do restaurante: dia das reservas e horários nas mensagens (RN12). */
    FUSO_HORARIO: z
      .string()
      .default('America/Sao_Paulo')
      .refine(fusoValido, 'Fuso horário desconhecido (ex.: America/Sao_Paulo).'),
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.JWT_SECRET !== 'troque-isto', {
    message: 'Defina JWT_SECRET em produção.',
    path: ['JWT_SECRET'],
  });

export const env = esquemaEnv.parse(process.env);
export type Env = typeof env;
