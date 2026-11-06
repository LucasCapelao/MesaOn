import { z } from 'zod';

// UC18 — Manter mesas e QR Codes (RF29)
export const mesaSchema = z.object({
  numero: z
    .number('Informe o número da mesa.')
    .int('O número deve ser inteiro.')
    .min(1, 'O número deve ser maior que zero.')
    .max(9999, 'Número muito alto.'),
  capacidade: z
    .number('Informe a capacidade.')
    .int('A capacidade deve ser um número inteiro.')
    .min(1, 'A capacidade deve ser de pelo menos 1 lugar.')
    .max(50, 'A capacidade deve ser de no máximo 50 lugares.'),
});
export type MesaEntradaDTO = z.infer<typeof mesaSchema>;

export const atualizarMesaSchema = mesaSchema.extend({ ativa: z.boolean() }).partial();
export type AtualizarMesaDTO = z.infer<typeof atualizarMesaSchema>;

export const formatoQrCodeSchema = z
  .enum(['png', 'svg'], 'Formato deve ser png ou svg.')
  .default('png');
export type FormatoQrCode = z.infer<typeof formatoQrCodeSchema>;
