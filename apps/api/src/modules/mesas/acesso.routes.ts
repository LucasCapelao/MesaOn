import { acessoMesaSchema } from '@mesaon/shared';
import { Router, type RequestHandler } from 'express';
import type { AcessoMesaService } from './acesso.service';

// UC01 — POST /api/mesas/:token/acesso (rota da mesa, sem login)
export function criarAcessoMesaRoutes(service: AcessoMesaService) {
  const acessar: RequestHandler<{ token: string }> = async (req, res) => {
    const dados = acessoMesaSchema.parse(req.body ?? {});
    res.json(await service.acessar(req.params.token, dados));
  };

  const router = Router({ mergeParams: true });
  router.post('/acesso', acessar);
  return router;
}
