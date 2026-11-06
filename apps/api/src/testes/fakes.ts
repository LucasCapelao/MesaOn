import { Perfil } from '@mesaon/shared';
import bcrypt from 'bcryptjs';
import { criarApp } from '../app';
import { criarContainer } from '../container';
import { criarServicoTokens } from '../modules/auth/tokens';
import type { Usuario, UsuarioRepository } from '../modules/usuarios/usuarios.repository';

export const SENHA_TESTE = 'senha-secreta';

/** Repositório de usuários em memória, para testes sem banco. */
export function criarUsuarioRepositoryEmMemoria(iniciais: Usuario[] = []) {
  const usuarios = new Map(iniciais.map((u) => [u.id, { ...u }]));

  const repositorio: UsuarioRepository = {
    buscarPorId: async (id) => usuarios.get(id) ?? null,
    buscarPorEmail: async (email) => [...usuarios.values()].find((u) => u.email === email) ?? null,
    listar: async () => [...usuarios.values()].sort((a, b) => a.nome.localeCompare(b.nome)),
    async criar(dados) {
      const usuario: Usuario = {
        id: crypto.randomUUID(),
        ativo: true,
        criadoEm: new Date(),
        ...dados,
      };
      usuarios.set(usuario.id, usuario);
      return usuario;
    },
    async atualizar(id, dados) {
      const atual = usuarios.get(id);
      if (!atual) throw new Error(`Usuário ${id} não existe`);
      const atualizado = { ...atual, ...dados };
      usuarios.set(id, atualizado);
      return atualizado;
    },
  };

  return { repositorio, usuarios };
}

// Custo baixo do bcrypt para os testes ficarem rápidos.
const hashTeste = bcrypt.hashSync(SENHA_TESTE, 4);

export function novoUsuario(dados: Partial<Usuario> = {}): Usuario {
  const id = dados.id ?? crypto.randomUUID();
  return {
    id,
    nome: 'Usuário Teste',
    email: `${id}@teste.local`,
    senhaHash: hashTeste,
    perfil: Perfil.GARCOM,
    ativo: true,
    criadoEm: new Date('2026-01-01T12:00:00Z'),
    ...dados,
  };
}

export const tokensTeste = criarServicoTokens('segredo-de-teste', '1h');

/** App Express completo com repositórios em memória. */
export function criarAppDeTeste(usuarios: Usuario[] = []) {
  const { repositorio } = criarUsuarioRepositoryEmMemoria(usuarios);
  const container = criarContainer({ usuarioRepository: repositorio }, tokensTeste);
  return criarApp(container);
}

/** Header Authorization com um JWT válido para o usuário. */
export async function bearer(usuario: Usuario) {
  return `Bearer ${await tokensTeste.gerar({ sub: usuario.id, perfil: usuario.perfil })}`;
}
