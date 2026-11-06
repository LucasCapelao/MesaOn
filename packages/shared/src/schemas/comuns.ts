import { z } from 'zod';

/** E-mail normalizado (sem espaços e em minúsculas). */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Informe um e-mail válido.'));

export const senhaSchema = z
  .string('Informe a senha.')
  .min(6, 'A senha deve ter pelo menos 6 caracteres.')
  .max(72, 'A senha deve ter no máximo 72 caracteres.'); // limite do bcrypt
