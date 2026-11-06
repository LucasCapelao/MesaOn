import { z } from 'zod';
import { FormaPagamento } from '../enums';

/**
 * UC13 — POST /comandas/encerrar. A mesa vem do QR Code lido (`tokenMesa`) ou, se a leitura
 * falhar, da comanda do chamado escolhido na lista (`comandaId`, UC13-A1). Exatamente um dos dois.
 */
export const encerrarContaSchema = z
  .object({
    tokenMesa: z.string().trim().min(1, 'Token da mesa inválido.').optional(),
    comandaId: z.string().trim().min(1, 'Comanda inválida.').optional(),
    formaPagamento: z.enum(FormaPagamento, 'Informe a forma de pagamento.'),
  })
  .refine((dados) => (dados.tokenMesa === undefined) !== (dados.comandaId === undefined), {
    message: 'Informe a mesa (tokenMesa) ou a comanda (comandaId).',
    path: ['tokenMesa'],
  });
export type EncerrarContaDTO = z.infer<typeof encerrarContaSchema>;
