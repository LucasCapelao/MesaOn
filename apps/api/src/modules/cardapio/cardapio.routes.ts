import { Perfil } from '@mesaon/shared';
import { Router } from 'express';
import type { MiddlewaresAutenticacao } from '../../middlewares/autenticacao';
import { criarCardapioController } from './cardapio.controller';
import type { CardapioService } from './cardapio.service';

// UC17 — /api/admin/categorias e /api/admin/produtos (somente ADMIN)
export function criarCardapioAdminRoutes(
  service: CardapioService,
  { exigirPerfil }: MiddlewaresAutenticacao,
) {
  const c = criarCardapioController(service);
  const router = Router();
  router.use(exigirPerfil(Perfil.ADMIN));

  router.get('/categorias', c.listarCategorias);
  router.post('/categorias', c.criarCategoria);
  router.patch('/categorias/:id', c.atualizarCategoria);
  router.delete('/categorias/:id', c.excluirCategoria);

  router.get('/produtos', c.listarProdutos);
  router.get('/produtos/:id', c.buscarProduto);
  router.post('/produtos', c.criarProduto);
  router.patch('/produtos/:id', c.atualizarProduto);
  router.patch('/produtos/:id/disponibilidade', c.alterarDisponibilidade);
  router.delete('/produtos/:id', c.excluirProduto);

  return router;
}

// UC02 — /api/mesas/:token/cardapio (rota da mesa, sem login)
export function criarCardapioMesaRoutes(service: CardapioService) {
  const c = criarCardapioController(service);
  const router = Router({ mergeParams: true });
  router.get('/cardapio', c.cardapioDaMesa);
  return router;
}
