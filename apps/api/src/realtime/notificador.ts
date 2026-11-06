import type { MesaStatusEvento, PedidoCriadoEvento, SetorPreparo } from '@mesaon/shared';

/**
 * Publica eventos de tempo real. Os services chamam o notificador **depois** do commit
 * no banco. O SocketGateway (Fase 5) implementa esta interface.
 */
export interface Notificador {
  pedidoCriado(setor: SetorPreparo, evento: PedidoCriadoEvento): void;
  mesaStatus(evento: MesaStatusEvento): void;
}

/** Não publica nada; usado até o SocketGateway existir e nos testes que não olham eventos. */
export const notificadorNulo: Notificador = {
  pedidoCriado: () => {},
  mesaStatus: () => {},
};
