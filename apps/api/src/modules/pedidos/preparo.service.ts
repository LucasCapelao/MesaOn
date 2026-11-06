import type { Perfil } from '@mesaon/shared';
import {
  SetorPreparo,
  StatusComanda,
  StatusItem,
  type FilaPreparoDTO,
  type ItemPreparoDTO,
} from '@mesaon/shared';
import { ConflitoDeEstado, NaoAutorizado, NaoEncontrado } from '../../errors';
import type { Notificador } from '../../realtime/notificador';
import { buscarMesaDoCliente } from '../mesas/acesso.service';
import type { MesaRepository } from '../mesas/mesas.repository';
import type { ItemComContexto, PedidoRepository } from './pedidos.repository';
import { assertTransicaoItem } from './transicoes';

interface Dependencias {
  pedidoRepository: PedidoRepository;
  mesaRepository: MesaRepository;
  notificador: Notificador;
  limiteAtrasoMinutos: number;
}

/** Setor que cada perfil de preparador pode alterar (a outra aba é só consulta, UC09-A1). */
const SETOR_DO_PERFIL: Partial<Record<Perfil, SetorPreparo>> = {
  COZINHA: SetorPreparo.COZINHA,
  BAR: SetorPreparo.BAR,
};

const itemNaoEncontrado = () => new NaoEncontrado('ITEM_NAO_ENCONTRADO', 'Item não encontrado.');

/** Outro terminal mudou o item entre a leitura e a gravação (UC09-E1). */
const alteradoPorOutro = () =>
  new ConflitoDeEstado(
    'TRANSICAO_INVALIDA',
    'Este item acabou de ser alterado em outro terminal. A fila foi atualizada.',
  );

export function paraItemPreparo(item: ItemComContexto): ItemPreparoDTO {
  return {
    id: item.id,
    pedidoId: item.pedidoId,
    mesaNumero: item.mesaNumero,
    nomeProduto: item.nomeProduto,
    setorPreparo: item.setorPreparo,
    quantidade: item.quantidade,
    removidos: item.removidos,
    adicionais: item.adicionais.map((a) => a.nome),
    observacao: item.observacao,
    status: item.status,
    criadoEm: item.pedidoCriadoEm.toISOString(),
    atualizadoEm: item.atualizadoEm.toISOString(),
  };
}

// UC09 — Gerenciar fila de preparo (RF12–RF15, RN06) e UC05 — cancelamento pelo cliente (RF08, RN05)
export function criarPreparoService({
  pedidoRepository,
  mesaRepository,
  notificador,
  limiteAtrasoMinutos,
}: Dependencias) {
  /** Publica depois da gravação: cliente e painel recebem o status; garçons, o "pronto" (UC10). */
  function publicarMudanca(item: ItemComContexto) {
    notificador.itemStatus(
      { mesaId: item.mesaId, setor: item.setorPreparo },
      { itemId: item.id, status: item.status, atualizadoEm: item.atualizadoEm.toISOString() },
    );
    if (item.status === StatusItem.PRONTO) {
      notificador.itemPronto({
        itemId: item.id,
        mesaNumero: item.mesaNumero,
        nomeProduto: item.nomeProduto,
        quantidade: item.quantidade,
      });
    }
  }

  async function mudarStatus(
    item: ItemComContexto,
    novo: StatusItem,
    extras?: { entreguePorId?: string },
  ) {
    assertTransicaoItem(item.status, novo);
    const atualizado = await pedidoRepository.atualizarStatusItem(
      item.id,
      item.status,
      novo,
      extras,
    );
    if (!atualizado) throw alteradoPorOutro();
    publicarMudanca(atualizado);
    return atualizado;
  }

  return {
    async listarFila(setor: SetorPreparo): Promise<FilaPreparoDTO> {
      const itens = await pedidoRepository.listarParaPreparo(setor);
      return { limiteAtrasoMinutos, itens: itens.map(paraItemPreparo) };
    },

    /** Preparador avança o item do próprio setor: Recebido → Em preparo → Pronto. */
    async avancarStatus(
      itemId: string,
      novo: typeof StatusItem.EM_PREPARO | typeof StatusItem.PRONTO,
      usuario: { perfil: Perfil },
    ): Promise<ItemPreparoDTO> {
      const item = await pedidoRepository.buscarItem(itemId);
      if (!item) throw itemNaoEncontrado();
      if (SETOR_DO_PERFIL[usuario.perfil] !== item.setorPreparo) {
        throw NaoAutorizado.semPermissao(
          `Este item é do setor ${item.setorPreparo === SetorPreparo.BAR ? 'Bar' : 'Cozinha'}.`,
        );
      }
      return paraItemPreparo(await mudarStatus(item, novo));
    },

    /** UC12 — Garçom confirma a entrega: Pronto → Entregue (RF19, RN06). */
    async confirmarEntrega(itemId: string, garcom: { id: string }): Promise<ItemPreparoDTO> {
      const item = await pedidoRepository.buscarItem(itemId);
      if (!item) throw itemNaoEncontrado();
      return paraItemPreparo(
        await mudarStatus(item, StatusItem.ENTREGUE, { entreguePorId: garcom.id }),
      );
    },

    /** UC13-E1 — Garçom cancela item ainda Recebido para poder encerrar a conta (RN05). */
    async cancelarItemPeloGarcom(itemId: string): Promise<ItemPreparoDTO> {
      const item = await pedidoRepository.buscarItem(itemId);
      if (!item || item.comandaStatus === StatusComanda.ENCERRADA) throw itemNaoEncontrado();
      return paraItemPreparo(await mudarStatus(item, StatusItem.CANCELADO));
    },

    /** Cliente cancela item da própria mesa enquanto Recebido (RN05, RNF08). */
    async cancelarItemDoCliente(token: string, itemId: string): Promise<void> {
      const mesa = await buscarMesaDoCliente(mesaRepository, token);
      const item = await pedidoRepository.buscarItem(itemId);
      if (!item || item.mesaId !== mesa.id || item.comandaStatus === StatusComanda.ENCERRADA) {
        throw itemNaoEncontrado();
      }
      await mudarStatus(item, StatusItem.CANCELADO);
    },
  };
}

export type PreparoService = ReturnType<typeof criarPreparoService>;
