import { criarPedidoSchema } from '@mesaon/shared';
import type { RequestHandler } from 'express';
import type { PedidosService } from './pedidos.service';

type ComToken = RequestHandler<{ token: string }>;

export function criarPedidosController(service: PedidosService) {
  return {
    criar: (async (req, res) => {
      const dados = criarPedidoSchema.parse(req.body);
      res.status(201).json(await service.criarPedido(req.params.token, dados));
    }) satisfies ComToken,

    listar: (async (req, res) => {
      res.json(await service.listarPedidos(req.params.token));
    }) satisfies ComToken,
  };
}
