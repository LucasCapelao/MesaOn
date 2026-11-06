import { z } from 'zod';
import { emailSchema } from './comuns';

// UC20 — Autenticar-se
export const loginSchema = z.object({
  email: emailSchema,
  senha: z.string('Informe a senha.').min(1, 'Informe a senha.'),
});
export type LoginDTO = z.infer<typeof loginSchema>;
