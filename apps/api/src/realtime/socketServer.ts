import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { env } from '../config/env';

// O SocketGateway, as salas e a autenticação do socket entram na Fase 5 (docs/06-eventos-tempo-real.md).
export function criarSocketServer(httpServer: HttpServer) {
  return new Server(httpServer, {
    cors: { origin: env.WEB_URL },
  });
}
