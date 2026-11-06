import { z } from 'zod';
import { SetorPreparo, StatusItem } from '../enums';

// UC09 — Gerenciar fila de preparo (RF12–RF14)
export const filaPreparoSchema = z.object({
  setor: z.enum(SetorPreparo, 'Informe o setor: COZINHA ou BAR.'),
});

/** O preparador só avança para Em preparo ou Pronto; Entregue é do garçom (UC12). */
export const atualizarStatusItemSchema = z.object({
  status: z.enum(
    [StatusItem.EM_PREPARO, StatusItem.PRONTO],
    'Status deve ser EM_PREPARO ou PRONTO.',
  ),
});
export type AtualizarStatusItemDTO = z.infer<typeof atualizarStatusItemSchema>;
