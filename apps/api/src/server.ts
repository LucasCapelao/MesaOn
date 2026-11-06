import { createServer } from 'node:http';
import { criarApp } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { criarContainer } from './container';
import { criarServicoTokens } from './modules/auth/tokens';
import { criarCardapioRepository } from './modules/cardapio/cardapio.repository';
import { criarMesaRepository } from './modules/mesas/mesas.repository';
import { criarUsuarioRepository } from './modules/usuarios/usuarios.repository';
import { criarSocketServer } from './realtime/socketServer';

const container = criarContainer(
  {
    usuarioRepository: criarUsuarioRepository(prisma),
    cardapioRepository: criarCardapioRepository(prisma),
    mesaRepository: criarMesaRepository(prisma),
  },
  { tokens: criarServicoTokens(env.JWT_SECRET, env.JWT_EXPIRES_IN), urlWeb: env.WEB_URL },
);

const httpServer = createServer(criarApp(container));
criarSocketServer(httpServer);

httpServer.listen(env.API_PORT, () => {
  console.log(`API do MesaOn ouvindo em http://localhost:${env.API_PORT}`);
});
