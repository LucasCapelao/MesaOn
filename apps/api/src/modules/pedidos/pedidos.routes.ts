import { Router } from 'express';
import { criarPedidosController } from './pedidos.controller';
import type { PedidosService } from './pedidos.service';

// UC04, UC05 — /api/mesas/:token/pedidos (rota da mesa, sem login)
export function criarPedidosMesaRoutes(service: PedidosService) {
  const c = criarPedidosController(service);
  const router = Router({ mergeParams: true });
  router.post('/pedidos', c.criar);
  router.get('/pedidos', c.listar);
  return router;
}
