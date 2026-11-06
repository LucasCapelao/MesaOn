import { Perfil, encerrarContaSchema } from '@mesaon/shared';
import { Router, type RequestHandler } from 'express';
import type { MiddlewaresAutenticacao } from '../../middlewares/autenticacao';
import { usuarioLogado } from '../../middlewares/usuarioLogado';
import type { PreparoService } from '../pedidos/preparo.service';
import type { ContasService } from './contas.service';

// UC07, UC08 — /api/mesas/:token/conta e /fechamento (rota da mesa, sem login)
export function criarContaMesaRoutes(service: ContasService) {
  const consultar: RequestHandler<{ token: string }> = async (req, res) => {
    res.json(await service.consultar(req.params.token));
  };
  const solicitarFechamento: RequestHandler<{ token: string }> = async (req, res) => {
    const { conta } = await service.solicitarFechamento(req.params.token);
    res.json(conta);
  };

  const router = Router({ mergeParams: true });
  router.get('/conta', consultar);
  router.post('/fechamento', solicitarFechamento);
  return router;
}

// UC13, UC14 — encerramento da conta e liberação da mesa pelo garçom
export function criarContasGarcomRoutes(
  servicos: { contas: ContasService; preparo: PreparoService },
  { exigirPerfil }: MiddlewaresAutenticacao,
) {
  const contaPorToken: RequestHandler<{ token: string }> = async (req, res) => {
    res.json(await servicos.contas.contaParaGarcom({ tokenMesa: req.params.token }));
  };
  const contaPorComanda: RequestHandler<{ id: string }> = async (req, res) => {
    res.json(await servicos.contas.contaParaGarcom({ comandaId: req.params.id }));
  };
  const encerrar: RequestHandler = async (req, res) => {
    const dados = encerrarContaSchema.parse(req.body);
    res.json(await servicos.contas.encerrar(dados, usuarioLogado(req)));
  };
  const liberar: RequestHandler<{ id: string }> = async (req, res) => {
    res.json(await servicos.contas.liberarMesa(req.params.id));
  };
  const cancelarItem: RequestHandler<{ id: string }> = async (req, res) => {
    res.json(await servicos.preparo.cancelarItemPeloGarcom(req.params.id));
  };

  const router = Router();
  const garcom = exigirPerfil(Perfil.GARCOM);
  router.get('/garcom/mesas/:token/conta', garcom, contaPorToken);
  router.get('/garcom/comandas/:id/conta', garcom, contaPorComanda);
  router.post('/comandas/encerrar', garcom, encerrar);
  router.patch('/mesas/:id/liberar', garcom, liberar);
  router.patch('/itens/:id/cancelar', garcom, cancelarItem);
  return router;
}
