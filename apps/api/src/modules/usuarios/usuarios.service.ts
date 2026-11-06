import {
  Perfil,
  type AtualizarUsuarioDTO,
  type CriarUsuarioDTO,
  type UsuarioDTO,
} from '@mesaon/shared';
import { ConflitoDeEstado, NaoEncontrado, RegraDeNegocio } from '../../errors';
import { gerarHashSenha } from '../auth/senha';
import { paraUsuarioDTO } from './usuarios.mapper';
import type { DadosAtualizacaoUsuario, UsuarioRepository } from './usuarios.repository';

interface Dependencias {
  usuarioRepository: UsuarioRepository;
}

const naoEncontrado = () => new NaoEncontrado('USUARIO_NAO_ENCONTRADO', 'Usuário não encontrado.');
const emailEmUso = () =>
  new ConflitoDeEstado('EMAIL_EM_USO', 'Já existe um usuário com este e-mail.');

// UC19 — Manter usuários (RF30)
export function criarUsuariosService({ usuarioRepository }: Dependencias) {
  async function buscarOuFalhar(id: string) {
    const usuario = await usuarioRepository.buscarPorId(id);
    if (!usuario) throw naoEncontrado();
    return usuario;
  }

  async function garantirEmailLivre(email: string, idAtual?: string) {
    const existente = await usuarioRepository.buscarPorEmail(email);
    if (existente && existente.id !== idAtual) throw emailEmUso();
  }

  return {
    async listar(): Promise<UsuarioDTO[]> {
      return (await usuarioRepository.listar()).map(paraUsuarioDTO);
    },

    async buscar(id: string): Promise<UsuarioDTO> {
      return paraUsuarioDTO(await buscarOuFalhar(id));
    },

    async criar({ senha, ...dados }: CriarUsuarioDTO): Promise<UsuarioDTO> {
      await garantirEmailLivre(dados.email);
      const usuario = await usuarioRepository.criar({
        ...dados,
        senhaHash: await gerarHashSenha(senha),
      });
      return paraUsuarioDTO(usuario);
    },

    /** `idSolicitante` é o admin logado: ele não pode se desativar nem perder o perfil ADMIN. */
    async atualizar(
      id: string,
      { senha, ...dados }: AtualizarUsuarioDTO,
      idSolicitante: string,
    ): Promise<UsuarioDTO> {
      await buscarOuFalhar(id);

      if (id === idSolicitante) {
        if (dados.ativo === false) {
          throw new RegraDeNegocio(
            'OPERACAO_NAO_PERMITIDA',
            'Você não pode desativar o próprio usuário.',
          );
        }
        if (dados.perfil !== undefined && dados.perfil !== Perfil.ADMIN) {
          throw new RegraDeNegocio(
            'OPERACAO_NAO_PERMITIDA',
            'Você não pode remover o perfil de administrador do próprio usuário.',
          );
        }
      }

      if (dados.email !== undefined) await garantirEmailLivre(dados.email, id);

      const alteracoes: DadosAtualizacaoUsuario = { ...dados };
      if (senha !== undefined) alteracoes.senhaHash = await gerarHashSenha(senha);

      return paraUsuarioDTO(await usuarioRepository.atualizar(id, alteracoes));
    },

    /** Exclusão lógica: preserva o histórico de chamados, entregas e comandas do funcionário. */
    async desativar(id: string, idSolicitante: string): Promise<void> {
      await buscarOuFalhar(id);
      if (id === idSolicitante) {
        throw new RegraDeNegocio(
          'OPERACAO_NAO_PERMITIDA',
          'Você não pode desativar o próprio usuário.',
        );
      }
      await usuarioRepository.atualizar(id, { ativo: false });
    },
  };
}

export type UsuariosService = ReturnType<typeof criarUsuariosService>;
