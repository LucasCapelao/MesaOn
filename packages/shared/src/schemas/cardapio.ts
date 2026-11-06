import { z } from 'zod';
import { SetorPreparo } from '../enums';

// UC17 — Manter cardápio (RF26–RF28). Valores monetários em centavos (RNF10).

const nome = (rotulo: string, max = 100) =>
  z
    .string(`Informe o nome ${rotulo}.`)
    .trim()
    .min(2, 'O nome deve ter pelo menos 2 caracteres.')
    .max(max, `O nome deve ter no máximo ${max} caracteres.`);

const centavos = z
  .number('Informe o preço.')
  .int('O preço deve estar em centavos.')
  .min(0, 'O preço não pode ser negativo.')
  .max(10_000_000, 'Preço muito alto.');

const ordem = z
  .number('Informe a ordem.')
  .int('A ordem deve ser um número inteiro.')
  .min(0, 'A ordem não pode ser negativa.');

export const categoriaSchema = z.object({
  nome: nome('da categoria', 60),
  ordem: ordem.default(0),
});
export type CategoriaEntradaDTO = z.input<typeof categoriaSchema>;

// Sem `.default()`: em atualização parcial, campo ausente não pode virar valor padrão.
export const atualizarCategoriaSchema = z
  .object({ nome: nome('da categoria', 60), ordem })
  .partial();
export type AtualizarCategoriaDTO = z.infer<typeof atualizarCategoriaSchema>;

export const ingredienteSchema = z.object({
  id: z.string().optional(),
  nome: nome('do ingrediente', 60),
  removivel: z.boolean().default(true),
});

export const adicionalSchema = z.object({
  id: z.string().optional(),
  nome: nome('do adicional', 60),
  precoCentavos: centavos,
});

const camposProduto = {
  nome: nome('do produto'),
  descricao: z.string().trim().max(500, 'A descrição deve ter no máximo 500 caracteres.').nullish(),
  fotoUrl: z.url('Informe uma URL válida para a foto.').nullish(),
  precoCentavos: centavos,
  setorPreparo: z.enum(SetorPreparo, 'Escolha o setor de preparo.'),
  disponivel: z.boolean().default(true),
  categoriaId: z.string('Escolha a categoria.').min(1, 'Escolha a categoria.'),
  ingredientes: z.array(ingredienteSchema).max(30).default([]),
  adicionais: z.array(adicionalSchema).max(30).default([]),
};

export const produtoSchema = z.object(camposProduto);
export type ProdutoEntradaDTO = z.input<typeof produtoSchema>;
export type ProdutoValidadoDTO = z.output<typeof produtoSchema>;

/** Atualização parcial. Se `ingredientes`/`adicionais` vierem, substituem a lista (itens com `id` são mantidos). */
export const atualizarProdutoSchema = z
  .object({
    ...camposProduto,
    disponivel: z.boolean(),
    ingredientes: z.array(ingredienteSchema).max(30),
    adicionais: z.array(adicionalSchema).max(30),
  })
  .partial();
export type AtualizarProdutoDTO = z.output<typeof atualizarProdutoSchema>;

export const disponibilidadeSchema = z.object({
  disponivel: z.boolean('Informe a disponibilidade.'),
});
