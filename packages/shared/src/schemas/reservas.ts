import { z } from 'zod';

// UC16 — Reservar mesa (RF24, RF25, RN12)

/** POST /reservas. `telefone` aceita máscara; guarda só os dígitos. */
export const criarReservaSchema = z.object({
  mesaId: z.string('Escolha a mesa.').trim().min(1, 'Escolha a mesa.'),
  nomeCliente: z
    .string('Informe o nome do cliente.')
    .trim()
    .min(2, 'Informe o nome do cliente.')
    .max(100, 'Use até 100 caracteres.'),
  telefone: z
    .string('Informe o telefone.')
    .transform((telefone) => telefone.replace(/\D/g, ''))
    .pipe(z.string().regex(/^\d{10,11}$/, 'Informe o telefone com DDD (10 ou 11 dígitos).')),
  dataHora: z.iso.datetime({ offset: true, error: 'Informe a data e a hora.' }),
  pessoas: z
    .number('Informe o número de pessoas.')
    .int('Informe o número de pessoas.')
    .min(1, 'Informe o número de pessoas.')
    .max(50, 'Para mais de 50 pessoas, combine com o restaurante.'),
});
export type CriarReservaDTO = z.infer<typeof criarReservaSchema>;
export type CriarReservaEntradaDTO = z.input<typeof criarReservaSchema>;

/** GET /reservas?data=AAAA-MM-DD (dia no fuso do restaurante; sem data, hoje). */
export const filtroReservasSchema = z.object({
  data: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a data no formato AAAA-MM-DD.')
    .optional(),
});
export type FiltroReservasDTO = z.infer<typeof filtroReservasSchema>;
