import { StatusReserva } from '@mesaon/shared';
import type { PrismaClient } from '../../generated/prisma/client';

export interface ReservaAtiva {
  id: string;
  nomeCliente: string;
  dataHora: Date;
}

export interface ReservaRepository {
  /** A próxima reserva ATIVA da mesa (a de horário mais cedo). */
  buscarAtivaDaMesa(mesaId: string): Promise<ReservaAtiva | null>;
}

export function criarReservaRepository(prisma: PrismaClient): ReservaRepository {
  return {
    buscarAtivaDaMesa: (mesaId) =>
      prisma.reserva.findFirst({
        where: { mesaId, status: StatusReserva.ATIVA },
        orderBy: { dataHora: 'asc' },
        select: { id: true, nomeCliente: true, dataHora: true },
      }),
  };
}
