import { atualizarMesaSchema, formatoQrCodeSchema, mesaSchema } from '@mesaon/shared';
import type { RequestHandler } from 'express';
import type { MesasService } from './mesas.service';

type ComId = RequestHandler<{ id: string }>;

export function criarMesasController(service: MesasService) {
  return {
    listar: (async (_req, res) => {
      res.json(await service.listar());
    }) satisfies RequestHandler,

    buscar: (async (req, res) => {
      res.json(await service.buscar(req.params.id));
    }) satisfies ComId,

    criar: (async (req, res) => {
      res.status(201).json(await service.criar(mesaSchema.parse(req.body)));
    }) satisfies RequestHandler,

    atualizar: (async (req, res) => {
      res.json(await service.atualizar(req.params.id, atualizarMesaSchema.parse(req.body)));
    }) satisfies ComId,

    desativar: (async (req, res) => {
      await service.desativar(req.params.id);
      res.status(204).end();
    }) satisfies ComId,

    qrCode: (async (req, res) => {
      const formato = formatoQrCodeSchema.parse(req.query.formato);
      const { mesa, imagem } = await service.qrCode(req.params.id, formato);
      const arquivo = `mesa-${String(mesa.numero).padStart(2, '0')}.${formato}`;
      res
        .type(imagem.tipo)
        .set('Content-Disposition', `inline; filename="${arquivo}"`)
        .set('Cache-Control', 'no-store')
        .send(imagem.conteudo);
    }) satisfies ComId,

    regenerarToken: (async (req, res) => {
      res.json(await service.regenerarToken(req.params.id));
    }) satisfies ComId,
  };
}
