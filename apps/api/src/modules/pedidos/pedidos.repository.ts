import {
  STATUS_PREPARO,
  StatusComanda,
  StatusItem,
  type AdicionalEscolhidoDTO,
  type SetorPreparo,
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

/** Item com o contexto necessário para o painel, as notificações e as regras de acesso. */
export interface ItemComContexto extends ItemPedido {
  pedidoId: string;
  pedidoCriadoEm: Date;
  comandaId: string;
  comandaStatus: StatusComanda;
  mesaId: string;
  mesaNumero: number;
}

export interface PedidoRepository {
  /**
   * Registra o pedido com os itens em RECEBIDO, travando a comanda (SELECT … FOR UPDATE).
   * Devolve `null` se a comanda deixou de estar ABERTA (ex.: fechamento pedido ao mesmo tempo, RN04).
   */
  registrar(comandaId: string, itens: NovoItemPedido[]): Promise<Pedido | null>;
  listarDaComanda(comandaId: string): Promise<Pedido[]>;
  /** Itens do setor em Recebido/Em preparo/Pronto, por ordem de chegada (UC09). */
  listarParaPreparo(setor: SetorPreparo): Promise<ItemComContexto[]>;
  buscarItem(id: string): Promise<ItemComContexto | null>;
  /**
   * Muda o status só se o item ainda estiver em `de` (outro terminal pode ter mudado antes).
   * Devolve `null` quando nada foi alterado.
   */
  atualizarStatusItem(
    id: string,
    de: StatusItem,
    para: StatusItem,
    extras?: { entreguePorId?: string },
  ): Promise<ItemComContexto | null>;
  /** Itens PRONTO aguardando entrega, do que ficou pronto há mais tempo para o mais recente. */
  listarProntos(): Promise<ItemComContexto[]>;
}

export const incluirItens = { itens: { orderBy: { ordem: 'asc' } } } as const;

export type ItemDoBanco = Omit<ItemPedido, 'adicionais'> & { adicionais: unknown };

export function paraItem(item: ItemDoBanco): ItemPedido {
  return {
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
  };
}

function paraPedido(pedido: { id: string; criadoEm: Date; itens: ItemDoBanco[] }): Pedido {
  return { id: pedido.id, criadoEm: pedido.criadoEm, itens: pedido.itens.map(paraItem) };
}

const incluirContexto = {
  pedido: {
    select: {
      id: true,
      criadoEm: true,
      comanda: { select: { id: true, status: true, mesa: { select: { id: true, numero: true } } } },
    },
  },
} as const;

type ItemComPedido = ItemDoBanco & {
  pedido: {
    id: string;
    criadoEm: Date;
    comanda: { id: string; status: StatusComanda; mesa: { id: string; numero: number } };
  };
};

function paraItemComContexto(item: ItemComPedido): ItemComContexto {
  return {
    ...paraItem(item),
    pedidoId: item.pedido.id,
    pedidoCriadoEm: item.pedido.criadoEm,
    comandaId: item.pedido.comanda.id,
    comandaStatus: item.pedido.comanda.status,
    mesaId: item.pedido.comanda.mesa.id,
    mesaNumero: item.pedido.comanda.mesa.numero,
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
              create: itens.map((item, ordem) => ({
                ...item,
                ordem,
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

    async listarParaPreparo(setor) {
      const itens = await prisma.itemPedido.findMany({
        where: { setorPreparo: setor, status: { in: [...STATUS_PREPARO] } },
        include: incluirContexto,
        orderBy: [{ pedido: { criadoEm: 'asc' } }, { ordem: 'asc' }],
      });
      return itens.map(paraItemComContexto);
    },

    async buscarItem(id) {
      const item = await prisma.itemPedido.findUnique({ where: { id }, include: incluirContexto });
      return item && paraItemComContexto(item);
    },

    async atualizarStatusItem(id, de, para, extras = {}) {
      const { count } = await prisma.itemPedido.updateMany({
        where: { id, status: de },
        data: { status: para, ...extras },
      });
      if (count === 0) return null;
      const item = await prisma.itemPedido.findUniqueOrThrow({
        where: { id },
        include: incluirContexto,
      });
      return paraItemComContexto(item);
    },

    async listarProntos() {
      const itens = await prisma.itemPedido.findMany({
        where: { status: StatusItem.PRONTO },
        include: incluirContexto,
        orderBy: { atualizadoEm: 'asc' },
      });
      return itens.map(paraItemComContexto);
    },
  };
}
