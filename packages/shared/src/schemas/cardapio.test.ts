import { describe, expect, it } from 'vitest';
import { atualizarCategoriaSchema, atualizarProdutoSchema, produtoSchema } from './cardapio';

describe('schemas de cardápio', () => {
  it('atualização parcial não preenche campos ausentes com valores padrão', () => {
    expect(atualizarCategoriaSchema.parse({ nome: 'Pratos' })).toEqual({ nome: 'Pratos' });
    expect(atualizarProdutoSchema.parse({ nome: 'Pudim' })).toEqual({ nome: 'Pudim' });
  });

  it('criação de produto aplica os padrões', () => {
    const produto = produtoSchema.parse({
      nome: 'Pudim',
      precoCentavos: 1690,
      setorPreparo: 'COZINHA',
      categoriaId: 'c1',
    });
    expect(produto).toMatchObject({ disponivel: true, ingredientes: [], adicionais: [] });
  });

  it('recusa preço fracionado (dinheiro em centavos, RNF10)', () => {
    const resultado = produtoSchema.safeParse({
      nome: 'Pudim',
      precoCentavos: 16.9,
      setorPreparo: 'COZINHA',
      categoriaId: 'c1',
    });
    expect(resultado.success).toBe(false);
  });
});
