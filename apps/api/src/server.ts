import { createServer } from 'node:http';
import { criarApp } from './app';
import { env } from './config/env';
import { criarSocketServer } from './realtime/socketServer';

const httpServer = createServer(criarApp());
criarSocketServer(httpServer);

httpServer.listen(env.API_PORT, () => {
  console.log(`API do MesaOn ouvindo em http://localhost:${env.API_PORT}`);
});
