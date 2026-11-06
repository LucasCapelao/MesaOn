import {
  calcularPrecoUnitario,
  type AdicionalDTO,
  type ItemPedidoEntradaDTO,
} from '@mesaon/shared';

/** Linha do carrinho (RF05). O preço é só para exibição; a API recalcula e congela (RNF10). */
export interface ItemCarrinho {
  chave: string;
  produtoId: string;
  nome: string;
  precoBaseCentavos: number;
  quantidade: number;
  removidos: string[];
  adicionais: AdicionalDTO[];
  observacao: string;
}

export type NovoItemCarrinho = Omit<ItemCarrinho, 'chave'>;

export type AcaoCarrinho =
  | { tipo: 'adicionar'; item: NovoItemCarrinho }
  | { tipo: 'quantidade'; chave: string; quantidade: number }
  | { tipo: 'remover'; chave: string }
  | { tipo: 'removerVarios'; chaves: string[] }
  | { tipo: 'limpar' };

export const QUANTIDADE_MAXIMA = 50;

export const precoUnitario = (item: Pick<ItemCarrinho, 'precoBaseCentavos' | 'adicionais'>) =>
  calcularPrecoUnitario(item.precoBaseCentavos, item.adicionais);

export const totalDaLinha = (item: ItemCarrinho) => precoUnitario(item) * item.quantidade;

export const subtotal = (itens: ItemCarrinho[]) => itens.reduce((t, i) => t + totalDaLinha(i), 0);

export const quantidadeTotal = (itens: ItemCarrinho[]) =>
  itens.reduce((t, i) => t + i.quantidade, 0);

/** Itens com a mesma personalização viram uma linha só. */
function assinatura(item: NovoItemCarrinho) {
  return JSON.stringify([
    item.produtoId,
    [...item.removidos].sort(),
    item.adicionais.map((a) => a.id).sort(),
    item.observacao.trim(),
  ]);
}

const limitar = (quantidade: number) => Math.min(QUANTIDADE_MAXIMA, Math.max(1, quantidade));

export function reduzirCarrinho(itens: ItemCarrinho[], acao: AcaoCarrinho): ItemCarrinho[] {
  switch (acao.tipo) {
    case 'adicionar': {
      const igual = itens.find((i) => assinatura(i) === assinatura(acao.item));
      if (igual) {
        return itens.map((i) =>
          i === igual ? { ...i, quantidade: limitar(i.quantidade + acao.item.quantidade) } : i,
        );
      }
      return [
        ...itens,
        { ...acao.item, quantidade: limitar(acao.item.quantidade), chave: crypto.randomUUID() },
      ];
    }
    case 'quantidade':
      return itens.map((i) =>
        i.chave === acao.chave ? { ...i, quantidade: limitar(acao.quantidade) } : i,
      );
    case 'remover':
      return itens.filter((i) => i.chave !== acao.chave);
    case 'removerVarios':
      return itens.filter((i) => !acao.chaves.includes(i.chave));
    case 'limpar':
      return [];
  }
}

/** Corpo do POST /mesas/{token}/pedidos, na mesma ordem das linhas do carrinho. */
export function paraItensDoPedido(itens: ItemCarrinho[]): ItemPedidoEntradaDTO[] {
  return itens.map((i) => ({
    produtoId: i.produtoId,
    quantidade: i.quantidade,
    removidos: i.removidos,
    adicionaisIds: i.adicionais.map((a) => a.id),
    observacao: i.observacao.trim() || undefined,
  }));
}

/** Resumo da personalização para exibir na linha ("sem picles, com bacon"). */
export function resumoPersonalizacao(item: {
  removidos: readonly string[];
  adicionais: readonly { nome: string }[];
}) {
  return [
    ...item.removidos.map((r) => `sem ${r.toLocaleLowerCase('pt-BR')}`),
    ...item.adicionais.map((a) => `com ${a.nome.toLocaleLowerCase('pt-BR')}`),
  ].join(', ');
}

/** Chave do carrinho da mesa no localStorage (sobrevive a recarregar a página, UC04-E3). */
export const chaveCarrinhoSalvo = (token: string) => `mesaon:carrinho:${token}`;
