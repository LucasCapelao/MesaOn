import { Perfil, filtroMesasSchema } from '@mesaon/shared';
import { Router, type RequestHandler } from 'express';
import type { MiddlewaresAutenticacao } from '../../middlewares/autenticacao';
import { usuarioLogado } from '../../middlewares/usuarioLogado';
import type { MesasService } from '../mesas/mesas.service';
import type { PreparoService } from '../pedidos/preparo.service';
import type { ChamadosService } from './chamados.service';

// UC10, UC11, UC12, UC15 — rotas do garçom e mapa de mesas
export function criarGarcomRoutes(
  servicos: { chamados: ChamadosService; preparo: PreparoService; mesas: MesasService },
  { exigirPerfil }: MiddlewaresAutenticacao,
) {
  const painel: RequestHandler = async (_req, res) => {
    res.json(await servicos.chamados.painel());
  };
  const atender: RequestHandler<{ id: string }> = async (req, res) => {
    res.json(await servicos.chamados.atender(req.params.id, usuarioLogado(req)));
  };
  const entregar: RequestHandler<{ id: string }> = async (req, res) => {
    res.json(await servicos.preparo.confirmarEntrega(req.params.id, usuarioLogado(req)));
  };
  const mapaMesas: RequestHandler = async (req, res) => {
    res.json(await servicos.mesas.listarMapa(filtroMesasSchema.parse(req.query)));
  };

  const router = Router();
  const garcom = exigirPerfil(Perfil.GARCOM);
  router.get('/garcom/painel', garcom, painel);
  router.patch('/chamados/:id/atender', garcom, atender);
  router.patch('/itens/:id/entregar', garcom, entregar);
  router.get('/mesas', exigirPerfil(Perfil.RECEPCAO, Perfil.GARCOM, Perfil.ADMIN), mapaMesas);
  return router;
}

// UC06 — POST /api/mesas/:token/chamados (rota da mesa, sem login)
export function criarChamadosMesaRoutes(service: ChamadosService) {
  const chamar: RequestHandler<{ token: string }> = async (req, res) => {
    const { chamado, novo } = await service.chamarGarcom(req.params.token);
    res.status(novo ? 201 : 200).json(chamado);
  };
  const router = Router({ mergeParams: true });
  router.post('/chamados', chamar);
  return router;
}
