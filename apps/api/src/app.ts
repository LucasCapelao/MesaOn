import cors from 'cors';
import express from 'express';
import { env } from './config/env';
import type { Container } from './container';
import { rotaNaoEncontrada, tratarErros } from './middlewares/erros';
import { criarAuthRoutes } from './modules/auth/auth.routes';
import { criarChamadosMesaRoutes, criarGarcomRoutes } from './modules/chamados/chamados.routes';
import {
  criarCardapioAdminRoutes,
  criarCardapioMesaRoutes,
} from './modules/cardapio/cardapio.routes';
import { criarContaMesaRoutes, criarContasGarcomRoutes } from './modules/contas/contas.routes';
import { criarAcessoMesaRoutes } from './modules/mesas/acesso.routes';
import { criarReservasRoutes } from './modules/reservas/reservas.routes';
import { criarMesasAdminRoutes } from './modules/mesas/mesas.routes';
import { criarPedidosMesaRoutes } from './modules/pedidos/pedidos.routes';
import { criarCancelamentoMesaRoutes, criarPreparoRoutes } from './modules/pedidos/preparo.routes';
import { criarUsuariosRoutes } from './modules/usuarios/usuarios.routes';

export function criarApp(container: Container) {
  const app = express();

  app.use(cors({ origin: env.WEB_URL }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', criarAuthRoutes(container.authService, container.autenticacao));
  app.use(
    '/api/admin/usuarios',
    criarUsuariosRoutes(container.usuariosService, container.autenticacao),
  );

  app.use(
    '/api/admin',
    criarCardapioAdminRoutes(container.cardapioService, container.autenticacao),
  );
  app.use(
    '/api/admin/mesas',
    criarMesasAdminRoutes(container.mesasService, container.autenticacao),
  );

  // Rotas da mesa (cliente): identificadas só pelo token do QR Code (RNF08)
  app.use(
    '/api/mesas/:token',
    criarAcessoMesaRoutes(container.acessoMesaService),
    criarCardapioMesaRoutes(container.cardapioService),
    criarPedidosMesaRoutes(container.pedidosService),
    criarCancelamentoMesaRoutes(container.preparoService),
    criarChamadosMesaRoutes(container.chamadosService),
    criarContaMesaRoutes(container.contasService),
  );
  app.use('/api', criarPreparoRoutes(container.preparoService, container.autenticacao));
  app.use(
    '/api',
    criarGarcomRoutes(
      {
        chamados: container.chamadosService,
        preparo: container.preparoService,
        mesas: container.mesasService,
      },
      container.autenticacao,
    ),
  );

  app.use(
    '/api',
    criarContasGarcomRoutes(
      { contas: container.contasService, preparo: container.preparoService },
      container.autenticacao,
    ),
  );

  app.use('/api/reservas', criarReservasRoutes(container.reservasService, container.autenticacao));

  app.use('/api', rotaNaoEncontrada);
  app.use(tratarErros);

  return app;
}
