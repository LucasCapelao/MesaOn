import type {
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
  /** `mesa:{mesaId}` e `setor:{setor}`. */
  itemStatus(destino: { mesaId: string; setor: SetorPreparo }, evento: ItemStatusEvento): void;
  /** `garcons`. */
  itemPronto(evento: ItemProntoEvento): void;
  /** `salao`. */
  mesaStatus(evento: MesaStatusEvento): void;
}

/** Não publica nada (scripts e testes que não olham eventos). */
export const notificadorNulo: Notificador = {
  pedidoCriado: () => {},
  itemStatus: () => {},
  itemPronto: () => {},
  mesaStatus: () => {},
};
