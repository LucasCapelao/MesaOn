// Composição das dependências: repositórios → services → middlewares.
// Os testes montam o mesmo container com repositórios em memória.
import { criarMiddlewaresAutenticacao } from './middlewares/autenticacao';
import { criarAuthService } from './modules/auth/auth.service';
import type { ServicoTokens } from './modules/auth/tokens';
import type { UsuarioRepository } from './modules/usuarios/usuarios.repository';
import { criarUsuariosService } from './modules/usuarios/usuarios.service';

export interface Repositorios {
  usuarioRepository: UsuarioRepository;
}

export function criarContainer(repositorios: Repositorios, tokens: ServicoTokens) {
  const authService = criarAuthService({ ...repositorios, tokens });
  const usuariosService = criarUsuariosService(repositorios);

  return {
    authService,
    usuariosService,
    autenticacao: criarMiddlewaresAutenticacao(authService),
  };
}

export type Container = ReturnType<typeof criarContainer>;
