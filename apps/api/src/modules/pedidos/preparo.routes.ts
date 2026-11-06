import { Perfil, atualizarStatusItemSchema, filaPreparoSchema } from '@mesaon/shared';
import { Router, type RequestHandler } from 'express';
import type { MiddlewaresAutenticacao } from '../../middlewares/autenticacao';
import { usuarioLogado } from '../../middlewares/usuarioLogado';
import type { PreparoService } from './preparo.service';

// UC09 — /api/preparo/itens e /api/itens/:id/status
export function criarPreparoRoutes(
  service: PreparoService,
  { exigirPerfil }: MiddlewaresAutenticacao,
) {
  const listar: RequestHandler = async (req, res) => {
    const { setor } = filaPreparoSchema.parse(req.query);
    res.json(await service.listarFila(setor));
  };

  const atualizarStatus: RequestHandler<{ id: string }> = async (req, res) => {
    const { status } = atualizarStatusItemSchema.parse(req.body);
    res.json(await service.avancarStatus(req.params.id, status, usuarioLogado(req)));
  };

  const router = Router();
  router.get('/preparo/itens', exigirPerfil(Perfil.COZINHA, Perfil.BAR, Perfil.ADMIN), listar);
  router.patch('/itens/:id/status', exigirPerfil(Perfil.COZINHA, Perfil.BAR), atualizarStatus);
  return router;
}

// UC05 — DELETE /api/mesas/:token/itens/:itemId (rota da mesa, sem login)
export function criarCancelamentoMesaRoutes(service: PreparoService) {
  const cancelar: RequestHandler<{ token: string; itemId: string }> = async (req, res) => {
    await service.cancelarItemDoCliente(req.params.token, req.params.itemId);
    res.status(204).end();
  };

  const router = Router({ mergeParams: true });
  router.delete('/itens/:itemId', cancelar);
  return router;
}
