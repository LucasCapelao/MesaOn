import type { LoginDTO, LoginRespostaDTO, Perfil, UsuarioDTO } from '@mesaon/shared';
import { NaoAutorizado, NaoEncontrado } from '../../errors';
import { paraUsuarioDTO } from '../usuarios/usuarios.mapper';
import type { UsuarioRepository } from '../usuarios/usuarios.repository';
import { compararSenha, obterHashFicticio } from './senha';
import type { ServicoTokens } from './tokens';

export interface UsuarioAutenticado {
  id: string;
  nome: string;
  perfil: Perfil;
}

interface Dependencias {
  usuarioRepository: UsuarioRepository;
  tokens: ServicoTokens;
}

// UC20 — Autenticar-se (RF31, RNF06)
export function criarAuthService({ usuarioRepository, tokens }: Dependencias) {
  return {
    async login({ email, senha }: LoginDTO): Promise<LoginRespostaDTO> {
      const usuario = await usuarioRepository.buscarPorEmail(email);
      const senhaConfere = await compararSenha(
        senha,
        usuario?.senhaHash ?? (await obterHashFicticio()),
      );

      if (!usuario || !senhaConfere || !usuario.ativo) {
        throw new NaoAutorizado('CREDENCIAIS_INVALIDAS', 'E-mail ou senha inválidos.');
      }

      const token = await tokens.gerar({ sub: usuario.id, perfil: usuario.perfil });
      return { token, usuario: paraUsuarioDTO(usuario) };
    },

    /**
     * Valida o JWT e confere no banco se o funcionário continua ativo.
     * O perfil vem do banco, então alterações feitas pelo admin valem na hora.
     */
    async validarToken(token: string): Promise<UsuarioAutenticado> {
      const { sub } = await tokens.verificar(token);
      const usuario = await usuarioRepository.buscarPorId(sub);
      if (!usuario?.ativo) {
        throw NaoAutorizado.naoAutenticado('Sessão inválida. Faça login novamente.');
      }
      return { id: usuario.id, nome: usuario.nome, perfil: usuario.perfil };
    },

    async usuarioAtual(id: string): Promise<UsuarioDTO> {
      const usuario = await usuarioRepository.buscarPorId(id);
      if (!usuario) throw new NaoEncontrado('USUARIO_NAO_ENCONTRADO', 'Usuário não encontrado.');
      return paraUsuarioDTO(usuario);
    },
  };
}

export type AuthService = ReturnType<typeof criarAuthService>;
