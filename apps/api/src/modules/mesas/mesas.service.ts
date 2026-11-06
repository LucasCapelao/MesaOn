import {
  StatusMesa,
  type AtualizarMesaDTO,
  type FiltroMesasDTO,
  type MesaResumoDTO,
  type FormatoQrCode,
  type MesaDTO,
  type MesaEntradaDTO,
} from '@mesaon/shared';
import { randomUUID } from 'node:crypto';
import { ConflitoDeEstado, NaoEncontrado } from '../../errors';
import { numeroEmUso, type Mesa, type MesaRepository } from './mesas.repository';
import { gerarQrCode } from './qrcode';

interface Dependencias {
  mesaRepository: MesaRepository;
  /** Base do link do QR Code (`WEB_URL`). */
  urlWeb: string;
  gerarToken?: () => string;
}

const mesaNaoEncontrada = () => new NaoEncontrado('MESA_NAO_ENCONTRADA', 'Mesa não encontrada.');

// UC18 — Manter mesas e QR Codes (RF29, RN01, RNF08)
export function criarMesasService({
  mesaRepository,
  urlWeb,
  gerarToken = randomUUID,
}: Dependencias) {
  const urlAcesso = (token: string) => `${urlWeb.replace(/\/$/, '')}/mesa/${token}`;
  const paraMesaDTO = (mesa: Mesa): MesaDTO => ({ ...mesa, urlAcesso: urlAcesso(mesa.token) });

  async function mesaOuFalhar(id: string) {
    const mesa = await mesaRepository.buscarPorId(id);
    if (!mesa) throw mesaNaoEncontrada();
    return mesa;
  }

  async function garantirNumeroLivre(numero: number, idAtual?: string) {
    const existente = await mesaRepository.buscarPorNumero(numero);
    if (existente && existente.id !== idAtual) throw numeroEmUso(numero);
  }

  /** Só se tira de uso uma mesa livre, para não abandonar clientes nem reservas. */
  function garantirPodeDesativar(mesa: Mesa) {
    if (mesa.status !== StatusMesa.LIVRE) {
      throw new ConflitoDeEstado(
        'MESA_EM_USO',
        `A mesa ${mesa.numero} não está livre e não pode ser desativada agora.`,
      );
    }
  }

  return {
    async listar(): Promise<MesaDTO[]> {
      return (await mesaRepository.listar()).map(paraMesaDTO);
    },

    /** UC15 — mapa de mesas ativas, com filtros por status e capacidade (RF22, RF23). */
    async listarMapa(filtro: FiltroMesasDTO = {}): Promise<MesaResumoDTO[]> {
      return (await mesaRepository.listar())
        .filter(
          (m) =>
            m.ativa &&
            (filtro.status === undefined || m.status === filtro.status) &&
            (filtro.capacidadeMin === undefined || m.capacidade >= filtro.capacidadeMin),
        )
        .map(({ id, numero, capacidade, status }) => ({ id, numero, capacidade, status }));
    },

    async buscar(id: string): Promise<MesaDTO> {
      return paraMesaDTO(await mesaOuFalhar(id));
    },

    async criar(dados: MesaEntradaDTO): Promise<MesaDTO> {
      await garantirNumeroLivre(dados.numero);
      return paraMesaDTO(await mesaRepository.criar(dados));
    },

    async atualizar(id: string, dados: AtualizarMesaDTO): Promise<MesaDTO> {
      const mesa = await mesaOuFalhar(id);
      if (dados.numero !== undefined) await garantirNumeroLivre(dados.numero, id);
      if (dados.ativa === false && mesa.ativa) garantirPodeDesativar(mesa);
      return paraMesaDTO(await mesaRepository.atualizar(id, dados));
    },

    /** Exclusão lógica (`ativa = false`): o histórico de comandas e reservas é preservado. */
    async desativar(id: string): Promise<void> {
      const mesa = await mesaOuFalhar(id);
      garantirPodeDesativar(mesa);
      await mesaRepository.atualizar(id, { ativa: false });
    },

    /** RN01: novo token invalida o QR Code impresso anterior. */
    async regenerarToken(id: string): Promise<MesaDTO> {
      await mesaOuFalhar(id);
      return paraMesaDTO(await mesaRepository.atualizar(id, { token: gerarToken() }));
    },

    async qrCode(id: string, formato: FormatoQrCode) {
      const mesa = await mesaOuFalhar(id);
      return { mesa: paraMesaDTO(mesa), imagem: await gerarQrCode(urlAcesso(mesa.token), formato) };
    },
  };
}

export type MesasService = ReturnType<typeof criarMesasService>;
