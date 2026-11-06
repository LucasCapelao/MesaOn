import { StatusComanda, StatusMesa, StatusReserva } from '@mesaon/shared';
import { Prisma, type PrismaClient } from '../../generated/prisma/client';

export interface Comanda {
  id: string;
  mesaId: string;
  status: StatusComanda;
  abertaEm: Date;
}

export interface ComandaRepository {
  /** A comanda Aberta ou em Fechamento solicitado da mesa (no máximo uma, pelo índice parcial). */
  buscarNaoEncerradaDaMesa(mesaId: string): Promise<Comanda | null>;
  /**
   * Abre a comanda, marca a mesa como Ocupada e, se houver, conclui a reserva — tudo numa transação.
   * Devolve `null` se outra comanda não encerrada foi aberta antes (acesso simultâneo).
   */
  abrir(dados: { mesaId: string; reservaId?: string }): Promise<Comanda | null>;
}

const selecao = { id: true, mesaId: true, status: true, abertaEm: true } as const;

export function criarComandaRepository(prisma: PrismaClient): ComandaRepository {
  return {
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
  };
}
