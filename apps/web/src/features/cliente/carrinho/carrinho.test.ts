import { describe, expect, it } from 'vitest';
import {
  paraItensDoPedido,
  reduzirCarrinho,
  resumoPersonalizacao,
  subtotal,
  type NovoItemCarrinho,
} from './carrinho';

const hamburguer: NovoItemCarrinho = {
  produtoId: 'p-hamb',
  nome: 'Hambúrguer',
  precoBaseCentavos: 4290,
  quantidade: 1,
  removidos: ['Picles'],
  adicionais: [{ id: 'a-bacon', nome: 'Bacon', precoCentavos: 700 }],
  observacao: '',
};

describe('carrinho (RF05)', () => {
  it('soma adicionais ao preço e multiplica pela quantidade', () => {
    const itens = reduzirCarrinho([], {
      tipo: 'adicionar',
      item: { ...hamburguer, quantidade: 2 },
    });

    expect(subtotal(itens)).toBe((4290 + 700) * 2);
  });

  it('junta itens com a mesma personalização e separa os diferentes', () => {
    let itens = reduzirCarrinho([], { tipo: 'adicionar', item: hamburguer });
    itens = reduzirCarrinho(itens, { tipo: 'adicionar', item: hamburguer });
    itens = reduzirCarrinho(itens, { tipo: 'adicionar', item: { ...hamburguer, removidos: [] } });

    expect(itens.map((i) => i.quantidade)).toEqual([2, 1]);
  });

  it('altera quantidade entre 1 e 50 e remove linhas', () => {
    let itens = reduzirCarrinho([], { tipo: 'adicionar', item: hamburguer });
    const chave = itens[0]!.chave;

    itens = reduzirCarrinho(itens, { tipo: 'quantidade', chave, quantidade: 0 });
    expect(itens[0]!.quantidade).toBe(1);
    itens = reduzirCarrinho(itens, { tipo: 'quantidade', chave, quantidade: 99 });
    expect(itens[0]!.quantidade).toBe(50);
    itens = reduzirCarrinho(itens, { tipo: 'remover', chave });
    expect(itens).toEqual([]);
  });

  it('monta o corpo do pedido com ids dos adicionais e observação aparada', () => {
    const itens = reduzirCarrinho([], {
      tipo: 'adicionar',
      item: { ...hamburguer, observacao: '  bem passado ' },
    });

    expect(paraItensDoPedido(itens)).toEqual([
      {
        produtoId: 'p-hamb',
        quantidade: 1,
        removidos: ['Picles'],
        adicionaisIds: ['a-bacon'],
        observacao: 'bem passado',
      },
    ]);
  });

  it('resume a personalização', () => {
    expect(resumoPersonalizacao(hamburguer)).toBe('sem picles, com bacon');
  });
});
