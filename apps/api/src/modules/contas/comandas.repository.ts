import {
  StatusChamado,
  StatusComanda,
  StatusMesa,
  StatusReserva,
  TipoChamado,
  type FormaPagamento,
} from '@mesaon/shared';
import { Prisma, type PrismaClient } from '../../generated/prisma/client';
import { incluirMesa, paraChamado, type Chamado } from '../chamados/chamados.repository';
import { paraItem, type ItemPedido } from '../pedidos/pedidos.repository';

export interface Comanda {
  id: string;
  mesaId: string;
  status: StatusComanda;
  abertaEm: Date;
}

/** Estado lido dentro da transação de encerramento, com comanda e mesa travadas. */
export interface SituacaoEncerramento {
  statusComanda: StatusComanda;
  statusMesa: StatusMesa;
  itens: ItemPedido[];
}

export interface ComandaEncerrada {
  id: string;
  mesaId: string;
  mesaNumero: number;
  formaPagamento: FormaPagamento;
  totalCentavos: number;
  encerradaEm: Date;
  /** Chamados que estavam abertos e foram atendidos no encerramento. */
  chamadosAtendidos: string[];
}

export interface ComandaRepository {
  buscarPorId(id: string): Promise<Comanda | null>;
  /** A comanda Aberta ou em Fechamento solicitado da mesa (no máximo uma, pelo índice parcial). */
  buscarNaoEncerradaDaMesa(mesaId: string): Promise<Comanda | null>;
  /**
   * Abre a comanda, marca a mesa como Ocupada e, se houver, conclui a reserva — tudo numa transação.
   * Devolve `null` se outra comanda não encerrada foi aberta antes (acesso simultâneo).
   */
  abrir(dados: { mesaId: string; reservaId?: string }): Promise<Comanda | null>;
  /**
   * UC08: comanda → Fechamento solicitado, abre o chamado FECHAMENTO e aplica o status de mesa
   * decidido por `decidirMesa`, numa transação com a comanda travada (RN04: um pedido
   * concorrente espera e é recusado). Devolve `null` se a comanda já não estava Aberta.
   */
  solicitarFechamento(
    comandaId: string,
    decidirMesa: (statusMesa: StatusMesa) => StatusMesa | null,
  ): Promise<{ chamado: Chamado; statusMesa: StatusMesa | null } | null>;
  /**
   * UC13: trava comanda e mesa, atende os chamados abertos e chama `decidir` com o estado atual.
   * `decidir` aplica as regras (RN09, transição da mesa) lançando erro de domínio — o que desfaz
   * a transação — ou devolve o total e o novo status da mesa.
   */
  encerrar(
    comandaId: string,
    dados: { formaPagamento: FormaPagamento; encerradaPorId: string },
    decidir: (situacao: SituacaoEncerramento) => { totalCentavos: number; statusMesa: StatusMesa },
  ): Promise<ComandaEncerrada>;
}

const selecao = { id: true, mesaId: true, status: true, abertaEm: true } as const;

type Travada = { status: StatusComanda; mesaId: string };

export function criarComandaRepository(prisma: PrismaClient): ComandaRepository {
  return {
    buscarPorId: (id) => prisma.comanda.findUnique({ where: { id }, select: selecao }),

    buscarNaoEncerradaDaMesa: (mesaId) =>
      prisma.comanda.findFirst({
        where: { mesaId, status: { not: StatusComanda.ENCERRADA } },
        select: selecao,
      }),

    async abrir({ mesaId, reservaId }) {
      try {
        return await prisma.$transaction(async (tx) => {
          const comanda = await tx.comanda.create({ data: { mesaId }, select: selecao });
          await tx.mesa.update({ where: { id: mesaId }, data: { status: StatusMesa.OCUPADA } });
          if (reservaId) {
            await tx.reserva.update({
              where: { id: reservaId },
              data: { status: StatusReserva.CONCLUIDA },
            });
          }
          return comanda;
        });
      } catch (erro) {
        // Índice único parcial "uma comanda não encerrada por mesa".
        if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
          return null;
        }
        throw erro;
      }
    },

    solicitarFechamento: (comandaId, decidirMesa) =>
      prisma.$transaction(async (tx) => {
        const [comanda] = await tx.$queryRaw<Travada[]>`
          SELECT status::text AS status, "mesaId" FROM "Comanda" WHERE id = ${comandaId} FOR UPDATE`;
        if (comanda?.status !== StatusComanda.ABERTA) return null;

        await tx.comanda.update({
          where: { id: comandaId },
          data: { status: StatusComanda.FECHAMENTO_SOLICITADO },
        });
        const chamado = await tx.chamado.create({
          data: { comandaId, tipo: TipoChamado.FECHAMENTO },
          include: incluirMesa,
        });
        // Ordem das travas: comanda → chamado → mesa, a mesma do atendimento e do encerramento.
        const [mesa] = await tx.$queryRaw<{ status: StatusMesa }[]>`
          SELECT status::text AS status FROM "Mesa" WHERE id = ${comanda.mesaId} FOR UPDATE`;
        const statusMesa = decidirMesa(mesa!.status);
        if (statusMesa) {
          await tx.mesa.update({ where: { id: comanda.mesaId }, data: { status: statusMesa } });
        }
        return { chamado: paraChamado(chamado), statusMesa };
      }),

    encerrar: (comandaId, { formaPagamento, encerradaPorId }, decidir) =>
      prisma.$transaction(async (tx) => {
        const [comanda] = await tx.$queryRaw<Travada[]>`
          SELECT status::text AS status, "mesaId" FROM "Comanda" WHERE id = ${comandaId} FOR UPDATE`;
        if (!comanda) throw new Error(`Comanda ${comandaId} não existe`);

        const itens = await tx.itemPedido.findMany({
          where: { pedido: { comandaId } },
          orderBy: [{ pedido: { criadoEm: 'asc' } }, { ordem: 'asc' }],
        });
        const encerradaEm = new Date();
        const atendidos = await tx.chamado.updateManyAndReturn({
          where: { comandaId, status: StatusChamado.ABERTO },
          data: {
            status: StatusChamado.ATENDIDO,
            atendidoEm: encerradaEm,
            atendidoPorId: encerradaPorId,
          },
          select: { id: true },
        });
        const [mesa] = await tx.$queryRaw<{ status: StatusMesa; numero: number }[]>`
          SELECT status::text AS status, numero FROM "Mesa" WHERE id = ${comanda.mesaId} FOR UPDATE`;

        const { totalCentavos, statusMesa } = decidir({
          statusComanda: comanda.status,
          statusMesa: mesa!.status,
          itens: itens.map(paraItem),
        });

        await tx.comanda.update({
          where: { id: comandaId },
          data: {
            status: StatusComanda.ENCERRADA,
            encerradaEm,
            formaPagamento,
            totalCentavos,
            encerradaPorId,
          },
        });
        await tx.mesa.update({ where: { id: comanda.mesaId }, data: { status: statusMesa } });

        return {
          id: comandaId,
          mesaId: comanda.mesaId,
          mesaNumero: mesa!.numero,
          formaPagamento,
          totalCentavos,
          encerradaEm,
          chamadosAtendidos: atendidos.map((c) => c.id),
        };
      }),
  };
}
