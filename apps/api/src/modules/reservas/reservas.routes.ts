import { Perfil, criarReservaSchema, filtroReservasSchema } from '@mesaon/shared';
import { Router, type RequestHandler } from 'express';
import type { MiddlewaresAutenticacao } from '../../middlewares/autenticacao';
import type { ReservasService } from './reservas.service';

// UC16 — /api/reservas (RF24, RF25). Nome e telefone só para Recepção e Admin (RNF11).
export function criarReservasRoutes(
  service: ReservasService,
  { exigirPerfil }: MiddlewaresAutenticacao,
) {
  const listar: RequestHandler = async (req, res) => {
    res.json(await service.listarDoDia(filtroReservasSchema.parse(req.query)));
  };
  const criar: RequestHandler = async (req, res) => {
    res.status(201).json(await service.criar(criarReservaSchema.parse(req.body)));
  };
  const cancelar: RequestHandler<{ id: string }> = async (req, res) => {
    res.json(await service.cancelar(req.params.id));
  };

  const router = Router();
  router.get('/', exigirPerfil(Perfil.RECEPCAO, Perfil.ADMIN), listar);
  router.post('/', exigirPerfil(Perfil.RECEPCAO), criar);
  router.patch('/:id/cancelar', exigirPerfil(Perfil.RECEPCAO), cancelar);
  return router;
}
