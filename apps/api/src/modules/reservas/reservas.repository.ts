import { StatusReserva, type StatusMesa } from '@mesaon/shared';
import type { PrismaClient } from '../../generated/prisma/client';

export interface ReservaAtiva {
  id: string;
  mesaId: string;
  nomeCliente: string;
  dataHora: Date;
}

export interface Reserva extends ReservaAtiva {
  mesaNumero: number;
  telefone: string;
  pessoas: number;
  status: StatusReserva;
  criadaEm: Date;
}

export interface NovaReserva {
  mesaId: string;
  nomeCliente: string;
  telefone: string;
  dataHora: Date;
  pessoas: number;
}

/** Mesa lida (e travada) dentro da transação de criação. */
export interface MesaParaReserva {
  numero: number;
  capacidade: number;
  status: StatusMesa;
  ativa: boolean;
}

export interface ReservaRepository {
  /** A próxima reserva ATIVA da mesa (a de horário mais cedo). */
  buscarAtivaDaMesa(mesaId: string): Promise<ReservaAtiva | null>;
  /** Reservas ATIVA da mesa, por horário. */
  listarAtivasDaMesa(mesaId: string): Promise<ReservaAtiva[]>;
  /** Reservas ATIVA com horário até `ate` (rotina do RN12). */
  listarAtivasAte(ate: Date): Promise<ReservaAtiva[]>;
  /** Reservas de qualquer status com horário em [inicio, fim), por horário. */
  listarPorPeriodo(inicio: Date, fim: Date): Promise<Reserva[]>;
  buscarPorId(id: string): Promise<Reserva | null>;
  /**
   * Cria a reserva numa transação com a mesa travada (SELECT … FOR UPDATE), para que duas
   * reservas simultâneas da mesma mesa não passem juntas pela checagem de conflito.
   * `validar` recebe a mesa (ou `null`) e as reservas ativas dela e lança erro de domínio para recusar.
   */
  criar(
    dados: NovaReserva,
    validar: (mesa: MesaParaReserva | null, ativas: ReservaAtiva[]) => void,
  ): Promise<Reserva>;
  /** Muda o status só se a reserva ainda estiver em `de`. `null` quando nada mudou. */
  atualizarStatus(id: string, de: StatusReserva, para: StatusReserva): Promise<Reserva | null>;
}

const selecaoAtiva = { id: true, mesaId: true, nomeCliente: true, dataHora: true } as const;
const incluirMesa = { mesa: { select: { numero: true } } } as const;

type ReservaDoBanco = Omit<Reserva, 'mesaNumero'> & { mesa: { numero: number } };

const paraReserva = ({ mesa, ...reserva }: ReservaDoBanco): Reserva => ({
  ...reserva,
  mesaNumero: mesa.numero,
});

export function criarReservaRepository(prisma: PrismaClient): ReservaRepository {
  return {
    buscarAtivaDaMesa: (mesaId) =>
      prisma.reserva.findFirst({
        where: { mesaId, status: StatusReserva.ATIVA },
        orderBy: { dataHora: 'asc' },
        select: selecaoAtiva,
      }),

    listarAtivasDaMesa: (mesaId) =>
      prisma.reserva.findMany({
        where: { mesaId, status: StatusReserva.ATIVA },
        orderBy: { dataHora: 'asc' },
        select: selecaoAtiva,
      }),

    listarAtivasAte: (ate) =>
      prisma.reserva.findMany({
        where: { status: StatusReserva.ATIVA, dataHora: { lte: ate } },
        orderBy: { dataHora: 'asc' },
        select: selecaoAtiva,
      }),

    async listarPorPeriodo(inicio, fim) {
      const reservas = await prisma.reserva.findMany({
        where: { dataHora: { gte: inicio, lt: fim } },
        orderBy: [{ dataHora: 'asc' }, { criadaEm: 'asc' }],
        include: incluirMesa,
      });
      return reservas.map(paraReserva);
    },

    async buscarPorId(id) {
      const reserva = await prisma.reserva.findUnique({ where: { id }, include: incluirMesa });
      return reserva && paraReserva(reserva);
    },

    criar: (dados, validar) =>
      prisma.$transaction(async (tx) => {
        const [mesa] = await tx.$queryRaw<MesaParaReserva[]>`
          SELECT numero, capacidade, status::text AS status, ativa
          FROM "Mesa" WHERE id = ${dados.mesaId} FOR UPDATE`;
        const ativas = mesa
          ? await tx.reserva.findMany({
              where: { mesaId: dados.mesaId, status: StatusReserva.ATIVA },
              orderBy: { dataHora: 'asc' },
              select: selecaoAtiva,
            })
          : [];
        validar(mesa ?? null, ativas);
        return paraReserva(await tx.reserva.create({ data: dados, include: incluirMesa }));
      }),

    async atualizarStatus(id, de, para) {
      const { count } = await prisma.reserva.updateMany({
        where: { id, status: de },
        data: { status: para },
      });
      if (count === 0) return null;
      const reserva = await prisma.reserva.findUniqueOrThrow({
        where: { id },
        include: incluirMesa,
      });
      return paraReserva(reserva);
    },
  };
}
