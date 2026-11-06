// Nomes e payloads dos eventos Socket.IO (docs/06-eventos-tempo-real.md).
import type { ItemPreparoDTO } from './dtos';
import type { StatusItem, StatusMesa, TipoChamado } from './enums';

export const EVENTOS = {
  PEDIDO_CRIADO: 'pedido:criado',
  ITEM_STATUS: 'item:status',
  ITEM_PRONTO: 'notificacao:item-pronto',
  CHAMADO_NOVO: 'chamado:novo',
  CHAMADO_ATENDIDO: 'chamado:atendido',
  MESA_STATUS: 'mesa:status',
  COMANDA_ENCERRADA: 'comanda:encerrada',
} as const;

export interface PedidoCriadoEvento {
  pedidoId: string;
  mesaNumero: number;
  criadoEm: string;
  /** Apenas os itens do setor da sala que recebe o evento. */
  itens: ItemPreparoDTO[];
}

export interface ItemStatusEvento {
  itemId: string;
  status: StatusItem;
  atualizadoEm: string;
}

export interface ItemProntoEvento {
  itemId: string;
  mesaNumero: number;
  nomeProduto: string;
  quantidade: number;
}

export interface ChamadoNovoEvento {
  chamadoId: string;
  mesaNumero: number;
  tipo: TipoChamado;
  totalCentavos?: number;
}

export interface ChamadoAtendidoEvento {
  chamadoId: string;
}

export interface MesaStatusEvento {
  mesaId: string;
  numero: number;
  status: StatusMesa;
}

export interface ComandaEncerradaEvento {
  comandaId: string;
}

/** Mapa evento → payload, para tipar servidor e cliente Socket.IO. */
export interface EventosServidor {
  'pedido:criado': (payload: PedidoCriadoEvento) => void;
  'item:status': (payload: ItemStatusEvento) => void;
  'notificacao:item-pronto': (payload: ItemProntoEvento) => void;
  'chamado:novo': (payload: ChamadoNovoEvento) => void;
  'chamado:atendido': (payload: ChamadoAtendidoEvento) => void;
  'mesa:status': (payload: MesaStatusEvento) => void;
  'comanda:encerrada': (payload: ComandaEncerradaEvento) => void;
}

/** Eventos enviados pelo cliente ao servidor. */
export const EVENTOS_CLIENTE = {
  ENTRAR_MESA: 'entrar:mesa',
} as const;

/**
 * `comandaEncerrada`: a comanda informada já não é a da mesa (foi encerrada enquanto o
 * cliente estava desconectado) — o app encerra a sessão, como no `comanda:encerrada`.
 */
export type RespostaEntrarMesa =
  { ok: true } | { ok: false; mensagem: string; comandaEncerrada?: boolean };

export interface EventosCliente {
  /**
   * O cliente da mesa pede para entrar na sala `mesa:{mesaId}`; o servidor valida o token e,
   * se vier `comandaId`, confere se ela ainda é a comanda aberta da mesa.
   */
  'entrar:mesa': (
    dados: { token: string; comandaId?: string },
    responder: (resposta: RespostaEntrarMesa) => void,
  ) => void;
}
