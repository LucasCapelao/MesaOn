import { z } from 'zod';
import { StatusMesa } from '../enums';

// UC15 — Visualizar mapa de mesas (RF22, RF23): GET /mesas?status=&capacidadeMin=
export const filtroMesasSchema = z.object({
  status: z.enum(StatusMesa, 'Status de mesa inválido.').optional(),
  capacidadeMin: z.coerce
    .number('Capacidade mínima inválida.')
    .int('Capacidade mínima inválida.')
    .min(1, 'Capacidade mínima inválida.')
    .optional(),
});
export type FiltroMesasDTO = z.infer<typeof filtroMesasSchema>;
