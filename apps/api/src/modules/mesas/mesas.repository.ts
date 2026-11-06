import type { StatusMesa } from '@mesaon/shared';
import { ConflitoDeEstado } from '../../errors';
import { Prisma, type PrismaClient } from '../../generated/prisma/client';

export interface Mesa {
  id: string;
  numero: number;
  capacidade: number;
  token: string;
  status: StatusMesa;
  ativa: boolean;
}

export interface DadosAtualizacaoMesa {
  numero?: number;
  capacidade?: number;
  ativa?: boolean;
  token?: string;
}

export interface MesaRepository {
  listar(): Promise<Mesa[]>;
  buscarPorId(id: string): Promise<Mesa | null>;
  buscarPorNumero(numero: number): Promise<Mesa | null>;
  buscarPorToken(token: string): Promise<Mesa | null>;
  criar(dados: { numero: number; capacidade: number }): Promise<Mesa>;
  atualizar(id: string, dados: DadosAtualizacaoMesa): Promise<Mesa>;
  /** Muda o status só se a mesa ainda estiver em `de` (outro garçom pode ter mudado antes). */
  atualizarStatus(id: string, de: StatusMesa, para: StatusMesa): Promise<Mesa | null>;
}

export const numeroEmUso = (numero: number) =>
  new ConflitoDeEstado('NUMERO_MESA_EM_USO', `Já existe uma mesa com o número ${numero}.`);

function ehViolacaoDeUnicidade(erro: unknown) {
  return erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002';
}

export function criarMesaRepository(prisma: PrismaClient): MesaRepository {
  return {
    listar: () => prisma.mesa.findMany({ orderBy: { numero: 'asc' } }),
    buscarPorId: (id) => prisma.mesa.findUnique({ where: { id } }),
    buscarPorNumero: (numero) => prisma.mesa.findUnique({ where: { numero } }),
    buscarPorToken: (token) => prisma.mesa.findUnique({ where: { token } }),

    async criar(dados) {
      try {
        return await prisma.mesa.create({ data: dados });
      } catch (erro) {
        if (ehViolacaoDeUnicidade(erro)) throw numeroEmUso(dados.numero);
        throw erro;
      }
    },

    async atualizar(id, dados) {
      try {
        return await prisma.mesa.update({ where: { id }, data: dados });
      } catch (erro) {
        if (ehViolacaoDeUnicidade(erro) && dados.numero !== undefined)
          throw numeroEmUso(dados.numero);
        throw erro;
      }
    },

    async atualizarStatus(id, de, para) {
      const { count } = await prisma.mesa.updateMany({
        where: { id, status: de },
        data: { status: para },
      });
      return count === 0 ? null : prisma.mesa.findUnique({ where: { id } });
    },
  };
}
