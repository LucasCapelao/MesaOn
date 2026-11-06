import { StatusChamado, type StatusMesa, type TipoChamado } from '@mesaon/shared';
import { Prisma, type PrismaClient } from '../../generated/prisma/client';

export interface Chamado {
  id: string;
  comandaId: string;
  mesaId: string;
  mesaNumero: number;
  tipo: TipoChamado;
  status: StatusChamado;
  criadoEm: Date;
}

/** Decide, dentro da transação, o novo status da mesa (RN08). `null` = não mudar. */
export type DecidirStatusMesa = (situacao: {
  statusMesa: StatusMesa;
  chamadosAbertosRestantes: number;
}) => StatusMesa | null;

export interface ChamadoRepository {
  buscarPorId(id: string): Promise<Chamado | null>;
  buscarAbertoDaComanda(comandaId: string, tipo: TipoChamado): Promise<Chamado | null>;
  /** Abertos, do mais antigo para o mais novo (RF17). */
  listarAbertos(): Promise<Chamado[]>;
  /**
   * Cria o chamado e aplica `statusMesa` na mesma transação. Se já houver um aberto do mesmo
   * tipo (índice parcial, ex.: dois toques simultâneos), devolve `null`.
   */
  abrir(
    dados: { comandaId: string; mesaId: string; tipo: TipoChamado },
    statusMesa: StatusMesa | null,
  ): Promise<Chamado | null>;
  /**
   * Marca como atendido só se ainda estiver ABERTO e aplica o status de mesa decidido por
   * `decidir`, tudo na mesma transação. Devolve `null` se outro garçom atendeu antes.
   */
  atender(
    id: string,
    atendidoPorId: string,
    decidir: DecidirStatusMesa,
  ): Promise<{ chamado: Chamado; statusMesa: StatusMesa | null } | null>;
}

export const incluirMesa = {
  comanda: { select: { mesa: { select: { id: true, numero: true } } } },
} as const;

type ChamadoDoBanco = {
  id: string;
  comandaId: string;
  tipo: TipoChamado;
  status: StatusChamado;
  criadoEm: Date;
  comanda: { mesa: { id: string; numero: number } };
};

export const paraChamado = (c: ChamadoDoBanco): Chamado => ({
  id: c.id,
  comandaId: c.comandaId,
  mesaId: c.comanda.mesa.id,
  mesaNumero: c.comanda.mesa.numero,
  tipo: c.tipo,
  status: c.status,
  criadoEm: c.criadoEm,
});

export function criarChamadoRepository(prisma: PrismaClient): ChamadoRepository {
  return {
    async buscarPorId(id) {
      const chamado = await prisma.chamado.findUnique({ where: { id }, include: incluirMesa });
      return chamado && paraChamado(chamado);
    },

    async buscarAbertoDaComanda(comandaId, tipo) {
      const chamado = await prisma.chamado.findFirst({
        where: { comandaId, tipo, status: StatusChamado.ABERTO },
        include: incluirMesa,
      });
      return chamado && paraChamado(chamado);
    },

    async listarAbertos() {
      const chamados = await prisma.chamado.findMany({
        where: { status: StatusChamado.ABERTO },
        include: incluirMesa,
        orderBy: { criadoEm: 'asc' },
      });
      return chamados.map(paraChamado);
    },

    async abrir({ comandaId, mesaId, tipo }, statusMesa) {
      try {
        return await prisma.$transaction(async (tx) => {
          const chamado = await tx.chamado.create({
            data: { comandaId, tipo },
            include: incluirMesa,
          });
          if (statusMesa)
            await tx.mesa.update({ where: { id: mesaId }, data: { status: statusMesa } });
          return paraChamado(chamado);
        });
      } catch (erro) {
        if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002')
          return null;
        throw erro;
      }
    },

    atender: (id, atendidoPorId, decidir) =>
      prisma.$transaction(async (tx) => {
        const { count } = await tx.chamado.updateMany({
          where: { id, status: StatusChamado.ABERTO },
          data: { status: StatusChamado.ATENDIDO, atendidoEm: new Date(), atendidoPorId },
        });
        if (count === 0) return null;

        const chamado = paraChamado(
          await tx.chamado.findUniqueOrThrow({ where: { id }, include: incluirMesa }),
        );
        // Trava a mesa para a decisão não correr com outro chamado sendo aberto.
        const [mesa] = await tx.$queryRaw<{ status: StatusMesa }[]>`
          SELECT status::text AS status FROM "Mesa" WHERE id = ${chamado.mesaId} FOR UPDATE`;
        const chamadosAbertosRestantes = await tx.chamado.count({
          where: { comandaId: chamado.comandaId, status: StatusChamado.ABERTO },
        });
        const statusMesa = decidir({ statusMesa: mesa!.status, chamadosAbertosRestantes });
        if (statusMesa) {
          await tx.mesa.update({ where: { id: chamado.mesaId }, data: { status: statusMesa } });
        }
        return { chamado, statusMesa };
      }),
  };
}
