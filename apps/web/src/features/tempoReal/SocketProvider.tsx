import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { conectarSocket, type SocketMesaOn } from '../../lib/socket';
import { SocketContext } from './contexto';

interface Props {
  children: ReactNode;
  /** JWT do funcionário; ausente para o cliente da mesa. */
  token?: string;
  /** Chamado a cada conexão (inclusive reconexões), ex.: para entrar na sala da mesa. */
  aoConectar?(socket: SocketMesaOn): void;
}

/**
 * Mantém uma conexão Socket.IO enquanto montado. Em toda reconexão, invalida as consultas
 * para ressincronizar o estado perdido durante a queda (RNF09; docs/06, regra 2) — exceto as
 * marcadas com `meta: { naoRecarregarAoReconectar: true }`, que têm efeito colateral.
 */
export function SocketProvider({ children, token, aoConectar }: Props) {
  const queryClient = useQueryClient();
  const socket = useMemo(() => conectarSocket(token), [token]);
  const aoConectarRef = useRef(aoConectar);
  useEffect(() => {
    aoConectarRef.current = aoConectar;
  });

  useEffect(() => {
    let jaConectou = false;
    const aoConectarSocket = () => {
      aoConectarRef.current?.(socket);
      if (jaConectou) {
        void queryClient.invalidateQueries({
          predicate: (consulta) => consulta.meta?.naoRecarregarAoReconectar !== true,
        });
      }
      jaConectou = true;
    };
    socket.on('connect', aoConectarSocket);
    socket.connect();
    return () => {
      socket.off('connect', aoConectarSocket);
      socket.disconnect();
    };
  }, [socket, queryClient]);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
}
