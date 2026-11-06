import { z } from 'zod';

// UC01 — Acessar mesa via QR Code
export const acessoMesaSchema = z.object({
  /** Exigido quando a mesa está reservada (UC01-A2). */
  nomeReserva: z.string().trim().min(1, 'Informe o nome da reserva.').max(100).optional(),
});
export type AcessoMesaEntradaDTO = z.infer<typeof acessoMesaSchema>;

// UC03/UC04 — Personalizar item e realizar pedido (RF03–RF06)
export const itemPedidoSchema = z.object({
  produtoId: z.string('Informe o produto.').min(1, 'Informe o produto.'),
  quantidade: z
    .number('Informe a quantidade.')
    .int('A quantidade deve ser um número inteiro.')
    .min(1, 'A quantidade mínima é 1.')
    .max(50, 'A quantidade máxima é 50.'),
  /** Nomes dos ingredientes removidos. */
  removidos: z.array(z.string().min(1)).max(30).default([]),
  adicionaisIds: z.array(z.string().min(1)).max(30).default([]),
  observacao: z
    .string()
    .trim()
    .max(200, 'A observação deve ter no máximo 200 caracteres.')
    .transform((texto) => texto || undefined)
    .optional(),
});
export type ItemPedidoEntradaDTO = z.input<typeof itemPedidoSchema>;

export const criarPedidoSchema = z.object({
  itens: z
    .array(itemPedidoSchema, 'Informe os itens do pedido.')
    .min(1, 'O pedido precisa ter pelo menos um item.')
    .max(50, 'O pedido pode ter no máximo 50 itens.'),
});
export type CriarPedidoEntradaDTO = z.input<typeof criarPedidoSchema>;
export type CriarPedidoDTO = z.output<typeof criarPedidoSchema>;
