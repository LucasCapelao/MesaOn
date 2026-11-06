import { createServer } from 'node:http';
import { criarApp } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { criarContainer } from './container';
import { iniciarRotinaReservas } from './jobs/reservas';
import { criarServicoTokens } from './modules/auth/tokens';
import { criarCardapioRepository } from './modules/cardapio/cardapio.repository';
import { criarChamadoRepository } from './modules/chamados/chamados.repository';
import { criarComandaRepository } from './modules/contas/comandas.repository';
import { criarMesaRepository } from './modules/mesas/mesas.repository';
import { criarPedidoRepository } from './modules/pedidos/pedidos.repository';
import { criarReservaRepository } from './modules/reservas/reservas.repository';
import { criarUsuarioRepository } from './modules/usuarios/usuarios.repository';
import {
  configurarConexoes,
  criarNotificadorSocket,
  criarSocketServer,
} from './realtime/socketGateway';

const httpServer = createServer();
const io = criarSocketServer(httpServer, env.WEB_URL);

const repositorios = {
  usuarioRepository: criarUsuarioRepository(prisma),
  cardapioRepository: criarCardapioRepository(prisma),
  mesaRepository: criarMesaRepository(prisma),
  comandaRepository: criarComandaRepository(prisma),
  reservaRepository: criarReservaRepository(prisma),
  pedidoRepository: criarPedidoRepository(prisma),
  chamadoRepository: criarChamadoRepository(prisma),
};

const container = criarContainer(repositorios, {
  tokens: criarServicoTokens(env.JWT_SECRET, env.JWT_EXPIRES_IN),
  urlWeb: env.WEB_URL,
  notificador: criarNotificadorSocket(io),
  limiteAtrasoMinutos: env.LIMITE_ATRASO_MINUTOS,
  taxaServicoPercentual: env.TAXA_SERVICO_PERCENTUAL,
  fuso: env.FUSO_HORARIO,
});

configurarConexoes(io, {
  authService: container.authService,
  mesaRepository: repositorios.mesaRepository,
  comandaRepository: repositorios.comandaRepository,
});
httpServer.on('request', criarApp(container));

httpServer.listen(env.API_PORT, () => {
  console.log(`API do MesaOn ouvindo em http://localhost:${env.API_PORT}`);
  iniciarRotinaReservas(container.reservasService); // RN12, a cada minuto
});
