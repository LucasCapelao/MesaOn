import type { EventosCliente, EventosServidor } from '@mesaon/shared';
import { io, type Socket } from 'socket.io-client';

export type SocketMesaOn = Socket<EventosServidor, EventosCliente>;

/**
 * Conexão Socket.IO com a própria origem (em dev, o Vite repassa /socket.io para a API).
 * Funcionários enviam o JWT em `auth.token`; o cliente da mesa conecta sem token.
 * Criado desconectado: quem usa chama `connect()` e `disconnect()` (ver SocketProvider).
 */
export function conectarSocket(token?: string): SocketMesaOn {
  return io({
    auth: token ? { token } : {},
    transports: ['websocket', 'polling'],
    autoConnect: false,
  });
}
