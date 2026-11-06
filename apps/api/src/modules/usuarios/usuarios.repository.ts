import type { Perfil } from '@mesaon/shared';
import { ConflitoDeEstado } from '../../errors';
import { Prisma, type PrismaClient } from '../../generated/prisma/client';

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  senhaHash: string;
  perfil: Perfil;
  ativo: boolean;
  criadoEm: Date;
}

export interface DadosNovoUsuario {
  nome: string;
  email: string;
  senhaHash: string;
  perfil: Perfil;
}

export type DadosAtualizacaoUsuario = Partial<DadosNovoUsuario & { ativo: boolean }>;

export interface UsuarioRepository {
  buscarPorId(id: string): Promise<Usuario | null>;
  buscarPorEmail(email: string): Promise<Usuario | null>;
  listar(): Promise<Usuario[]>;
  criar(dados: DadosNovoUsuario): Promise<Usuario>;
  atualizar(id: string, dados: DadosAtualizacaoUsuario): Promise<Usuario>;
}

const emailEmUso = () =>
  new ConflitoDeEstado('EMAIL_EM_USO', 'Já existe um usuário com este e-mail.');

function ehViolacaoDeUnicidade(erro: unknown) {
  return erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002';
}

export function criarUsuarioRepository(prisma: PrismaClient): UsuarioRepository {
  return {
    buscarPorId: (id) => prisma.usuario.findUnique({ where: { id } }),
    buscarPorEmail: (email) => prisma.usuario.findUnique({ where: { email } }),
    listar: () => prisma.usuario.findMany({ orderBy: { nome: 'asc' } }),

    async criar(dados) {
      try {
        return await prisma.usuario.create({ data: dados });
      } catch (erro) {
        if (ehViolacaoDeUnicidade(erro)) throw emailEmUso();
        throw erro;
      }
    },

    async atualizar(id, dados) {
      try {
        return await prisma.usuario.update({ where: { id }, data: dados });
      } catch (erro) {
        if (ehViolacaoDeUnicidade(erro)) throw emailEmUso();
        throw erro;
      }
    },
  };
}
