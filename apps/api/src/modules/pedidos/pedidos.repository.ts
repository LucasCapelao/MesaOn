import {
  StatusComanda,
  type AdicionalEscolhidoDTO,
  type SetorPreparo,
  type StatusItem,
} from '@mesaon/shared';
import type { PrismaClient } from '../../generated/prisma/client';

export interface NovoItemPedido {
  produtoId: string;
  nomeProduto: string;
  setorPreparo: SetorPreparo;
  quantidade: number;
  precoUnitCentavos: number;
  removidos: string[];
  adicionais: AdicionalEscolhidoDTO[];
  observacao: string | null;
}

export interface ItemPedido extends NovoItemPedido {
  id: string;
  status: StatusItem;
  atualizadoEm: Date;
}

export interface Pedido {
  id: string;
  criadoEm: Date;
  itens: ItemPedido[];
}

export interface PedidoRepository {
  /**
   * Registra o pedido com os itens em RECEBIDO, travando a comanda (SELECT … FOR UPDATE).
   * Devolve `null` se a comanda deixou de estar ABERTA (ex.: fechamento pedido ao mesmo tempo, RN04).
   */
  registrar(comandaId: string, itens: NovoItemPedido[]): Promise<Pedido | null>;
  listarDaComanda(comandaId: string): Promise<Pedido[]>;
}

const incluirItens = { itens: { orderBy: { id: 'asc' } } } as const;

type ItemDoBanco = Omit<ItemPedido, 'adicionais'> & { adicionais: unknown };

function paraPedido(pedido: { id: string; criadoEm: Date; itens: ItemDoBanco[] }): Pedido {
  return {
    id: pedido.id,
    criadoEm: pedido.criadoEm,
    itens: pedido.itens.map((item) => ({
      id: item.id,
      produtoId: item.produtoId,
      nomeProduto: item.nomeProduto,
      setorPreparo: item.setorPreparo,
      quantidade: item.quantidade,
      precoUnitCentavos: item.precoUnitCentavos,
      removidos: item.removidos,
      // Coluna JSON gravada por este repositório: sempre [{ nome, precoCentavos }].
      adicionais: item.adicionais as AdicionalEscolhidoDTO[],
      observacao: item.observacao,
      status: item.status,
      atualizadoEm: item.atualizadoEm,
    })),
  };
}

export function criarPedidoRepository(prisma: PrismaClient): PedidoRepository {
  return {
    async registrar(comandaId, itens) {
      const pedido = await prisma.$transaction(async (tx) => {
        const [comanda] = await tx.$queryRaw<{ status: string }[]>`
          SELECT status::text AS status FROM "Comanda" WHERE id = ${comandaId} FOR UPDATE`;
        if (comanda?.status !== StatusComanda.ABERTA) return null;

        return tx.pedido.create({
          data: {
            comandaId,
            itens: {
              create: itens.map((item) => ({
                ...item,
                adicionais: item.adicionais.map(({ nome, precoCentavos }) => ({
                  nome,
                  precoCentavos,
                })),
              })),
            },
          },
          include: incluirItens,
        });
      });
      return pedido && paraPedido(pedido);
    },

    async listarDaComanda(comandaId) {
      const pedidos = await prisma.pedido.findMany({
        where: { comandaId },
        include: incluirItens,
        orderBy: { criadoEm: 'asc' },
      });
      return pedidos.map(paraPedido);
    },
  };
}
