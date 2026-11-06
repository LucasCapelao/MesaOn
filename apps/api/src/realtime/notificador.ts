import type {
  ChamadoAtendidoEvento,
  ChamadoNovoEvento,
  ComandaEncerradaEvento,
  ItemProntoEvento,
  ItemStatusEvento,
  MesaStatusEvento,
  PedidoCriadoEvento,
  SetorPreparo,
} from '@mesaon/shared';

/**
 * Publica eventos de tempo real (docs/06-eventos-tempo-real.md). Os services chamam o
 * notificador **depois** do commit no banco. O SocketGateway implementa.
 */
export interface Notificador {
  /** `setor:{setor}` — apenas os itens daquele setor. */
  pedidoCriado(setor: SetorPreparo, evento: PedidoCriadoEvento): void;
  /** `mesa:{mesaId}`, `setor:{setor}` e `garcons` (para a lista de prontos de todos os garçons). */
  itemStatus(destino: { mesaId: string; setor: SetorPreparo }, evento: ItemStatusEvento): void;
  /** `garcons`. */
  itemPronto(evento: ItemProntoEvento): void;
  /** `garcons`. */
  chamadoNovo(evento: ChamadoNovoEvento): void;
  /** `garcons` e `mesa:{mesaId}`. */
  chamadoAtendido(mesaId: string, evento: ChamadoAtendidoEvento): void;
  /** `salao`. */
  mesaStatus(evento: MesaStatusEvento): void;
  /** `mesa:{mesaId}` — o app do cliente encerra a sessão (UC13). */
  comandaEncerrada(mesaId: string, evento: ComandaEncerradaEvento): void;
}

/** Não publica nada (scripts e testes que não olham eventos). */
export const notificadorNulo: Notificador = {
  pedidoCriado: () => {},
  itemStatus: () => {},
  itemPronto: () => {},
  chamadoNovo: () => {},
  chamadoAtendido: () => {},
  mesaStatus: () => {},
  comandaEncerrada: () => {},
};
