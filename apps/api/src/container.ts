// Composição das dependências: repositórios → services → middlewares.
// Os testes montam o mesmo container com repositórios em memória.
import { criarMiddlewaresAutenticacao } from './middlewares/autenticacao';
import { criarAuthService } from './modules/auth/auth.service';
import type { ServicoTokens } from './modules/auth/tokens';
import type { CardapioRepository } from './modules/cardapio/cardapio.repository';
import { criarCardapioService } from './modules/cardapio/cardapio.service';
import type { MesaRepository } from './modules/mesas/mesas.repository';
import { criarMesasService } from './modules/mesas/mesas.service';
import type { UsuarioRepository } from './modules/usuarios/usuarios.repository';
import { criarUsuariosService } from './modules/usuarios/usuarios.service';

export interface Repositorios {
  usuarioRepository: UsuarioRepository;
  cardapioRepository: CardapioRepository;
  mesaRepository: MesaRepository;
}

export interface Configuracao {
  tokens: ServicoTokens;
  urlWeb: string;
}

export function criarContainer(repositorios: Repositorios, { tokens, urlWeb }: Configuracao) {
  const authService = criarAuthService({ ...repositorios, tokens });

  return {
    authService,
    usuariosService: criarUsuariosService(repositorios),
    cardapioService: criarCardapioService(repositorios),
    mesasService: criarMesasService({ ...repositorios, urlWeb }),
    autenticacao: criarMiddlewaresAutenticacao(authService),
  };
}

export type Container = ReturnType<typeof criarContainer>;
