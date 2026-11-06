import {
  EVENTOS,
  EVENTOS_CLIENTE,
  Perfil,
  SetorPreparo,
  type EventosCliente,
  type EventosServidor,
} from '@mesaon/shared';
import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { z } from 'zod';
import { ErroDominio } from '../errors';
import type { AuthService, UsuarioAutenticado } from '../modules/auth/auth.service';
import { buscarMesaDoCliente } from '../modules/mesas/acesso.service';
import type { MesaRepository } from '../modules/mesas/mesas.repository';
import type { Notificador } from './notificador';

interface DadosSocket {
  usuario?: UsuarioAutenticado;
}

export type ServidorSocket = Server<
  EventosCliente,
  EventosServidor,
  Record<string, never>,
  DadosSocket
>;

/** Salas de docs/06-eventos-tempo-real.md. */
export const salas = {
  mesa: (mesaId: string) => `mesa:${mesaId}`,
  setor: (setor: SetorPreparo) => `setor:${setor}`,
  garcons: 'garcons',
  salao: 'salao',
} as const;

/** Salas em que o funcionário entra automaticamente no handshake. */
export function salasDoPerfil(perfil: Perfil): string[] {
  switch (perfil) {
    case Perfil.COZINHA:
      return [salas.setor(SetorPreparo.COZINHA)];
    case Perfil.BAR:
      return [salas.setor(SetorPreparo.BAR)];
    case Perfil.GARCOM:
      return [salas.garcons, salas.salao];
    case Perfil.RECEPCAO:
      return [salas.salao];
    case Perfil.ADMIN:
      return [salas.setor(SetorPreparo.COZINHA), salas.setor(SetorPreparo.BAR), salas.salao];
  }
}

export function criarSocketServer(httpServer: HttpServer, origemWeb: string): ServidorSocket {
  return new Server(httpServer, { cors: { origin: origemWeb } });
}

/** SocketGateway: implementação do Notificador que emite para as salas certas. */
export function criarNotificadorSocket(io: ServidorSocket): Notificador {
  return {
    pedidoCriado: (setor, evento) => io.to(salas.setor(setor)).emit(EVENTOS.PEDIDO_CRIADO, evento),
    itemStatus: ({ mesaId, setor }, evento) =>
      io
        .to([salas.mesa(mesaId), salas.setor(setor), salas.garcons])
        .emit(EVENTOS.ITEM_STATUS, evento),
    itemPronto: (evento) => io.to(salas.garcons).emit(EVENTOS.ITEM_PRONTO, evento),
    chamadoNovo: (evento) => io.to(salas.garcons).emit(EVENTOS.CHAMADO_NOVO, evento),
    chamadoAtendido: (mesaId, evento) =>
      io.to([salas.garcons, salas.mesa(mesaId)]).emit(EVENTOS.CHAMADO_ATENDIDO, evento),
    mesaStatus: (evento) => io.to(salas.salao).emit(EVENTOS.MESA_STATUS, evento),
  };
}

const entrarMesaSchema = z.object({ token: z.string().min(1) });

/**
 * Autenticação e salas (docs/03, seção 4):
 * - funcionário envia o JWT em `auth.token` e entra nas salas do perfil;
 * - cliente conecta sem token e pede `entrar:mesa { token }`; o servidor valida e o põe em `mesa:{mesaId}`.
 */
export function configurarConexoes(
  io: ServidorSocket,
  deps: { authService: AuthService; mesaRepository: MesaRepository },
) {
  io.use(async (socket, next) => {
    const token: unknown = socket.handshake.auth?.token;
    if (token === undefined || token === null || token === '') return next(); // cliente da mesa
    try {
      if (typeof token !== 'string') throw new Error();
      socket.data.usuario = await deps.authService.validarToken(token);
      next();
    } catch {
      next(new Error('NAO_AUTENTICADO'));
    }
  });

  io.on('connection', (socket) => {
    const { usuario } = socket.data;
    if (usuario) void socket.join(salasDoPerfil(usuario.perfil));

    socket.on(EVENTOS_CLIENTE.ENTRAR_MESA, async (dados, responder) => {
      if (typeof responder !== 'function') return;
      const entrada = entrarMesaSchema.safeParse(dados);
      if (!entrada.success || usuario) {
        responder({ ok: false, mensagem: 'Pedido inválido.' });
        return;
      }
      try {
        const mesa = await buscarMesaDoCliente(deps.mesaRepository, entrada.data.token);
        for (const sala of socket.rooms) {
          if (sala.startsWith('mesa:')) void socket.leave(sala);
        }
        await socket.join(salas.mesa(mesa.id));
        responder({ ok: true });
      } catch (erro) {
        responder({
          ok: false,
          mensagem: erro instanceof ErroDominio ? erro.message : 'Não foi possível entrar na mesa.',
        });
      }
    });
  });
}
