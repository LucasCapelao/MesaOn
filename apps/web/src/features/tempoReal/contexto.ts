import type { EventosServidor } from '@mesaon/shared';
import { createContext, useContext, useEffect, useRef } from 'react';
import type { SocketMesaOn } from '../../lib/socket';

export const SocketContext = createContext<SocketMesaOn | null>(null);

/** Assina um evento do servidor enquanto o componente estiver montado. */
export function useEvento<E extends keyof EventosServidor>(
  evento: E,
  tratador: EventosServidor[E],
) {
  const socket = useContext(SocketContext);
  const ref = useRef(tratador);
  useEffect(() => {
    ref.current = tratador;
  });

  useEffect(() => {
    if (!socket) return;
    const ouvinte = (...args: Parameters<EventosServidor[E]>) =>
      (ref.current as (...a: Parameters<EventosServidor[E]>) => void)(...args);
    // O socket.io-client não relaciona a genérica E ao ouvinte; EventosServidor garante o payload.
    socket.on(evento, ouvinte as never);
    return () => {
      socket.off(evento, ouvinte as never);
    };
  }, [socket, evento]);
}
