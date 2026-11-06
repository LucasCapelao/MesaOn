import { z } from 'zod';
import { Perfil } from '../enums';
import { emailSchema, senhaSchema } from './comuns';

// UC19 — Manter usuários
const nomeSchema = z
  .string('Informe o nome.')
  .trim()
  .min(2, 'O nome deve ter pelo menos 2 caracteres.')
  .max(100, 'O nome deve ter no máximo 100 caracteres.');

const perfilSchema = z.enum(Perfil, 'Perfil inválido.');

export const criarUsuarioSchema = z.object({
  nome: nomeSchema,
  email: emailSchema,
  senha: senhaSchema,
  perfil: perfilSchema,
});
export type CriarUsuarioDTO = z.infer<typeof criarUsuarioSchema>;

export const atualizarUsuarioSchema = z
  .object({
    nome: nomeSchema,
    email: emailSchema,
    senha: senhaSchema,
    perfil: perfilSchema,
    ativo: z.boolean('Informe se o usuário está ativo.'),
  })
  .partial();
export type AtualizarUsuarioDTO = z.infer<typeof atualizarUsuarioSchema>;
