import { Perfil } from '@mesaon/shared';
import { Router } from 'express';
import type { MiddlewaresAutenticacao } from '../../middlewares/autenticacao';
import { criarMesasController } from './mesas.controller';
import type { MesasService } from './mesas.service';

// UC18 — /api/admin/mesas (somente ADMIN)
export function criarMesasAdminRoutes(
  service: MesasService,
  { exigirPerfil }: MiddlewaresAutenticacao,
) {
  const c = criarMesasController(service);
  const router = Router();
  router.use(exigirPerfil(Perfil.ADMIN));

  router.get('/', c.listar);
  router.get('/:id', c.buscar);
  router.post('/', c.criar);
  router.patch('/:id', c.atualizar);
  router.delete('/:id', c.desativar);
  router.get('/:id/qrcode', c.qrCode);
  router.post('/:id/qrcode/regenerar', c.regenerarToken);

  return router;
}
