import {
  atualizarCategoriaSchema,
  atualizarProdutoSchema,
  categoriaSchema,
  disponibilidadeSchema,
  produtoSchema,
} from '@mesaon/shared';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import type { CardapioService } from './cardapio.service';

type ComId = RequestHandler<{ id: string }>;

const filtroProdutosSchema = z.object({ categoriaId: z.string().min(1).optional() });

export function criarCardapioController(service: CardapioService) {
  return {
    listarCategorias: (async (_req, res) => {
      res.json(await service.listarCategorias());
    }) satisfies RequestHandler,

    criarCategoria: (async (req, res) => {
      res.status(201).json(await service.criarCategoria(categoriaSchema.parse(req.body)));
    }) satisfies RequestHandler,

    atualizarCategoria: (async (req, res) => {
      res.json(
        await service.atualizarCategoria(req.params.id, atualizarCategoriaSchema.parse(req.body)),
      );
    }) satisfies ComId,

    excluirCategoria: (async (req, res) => {
      await service.excluirCategoria(req.params.id);
      res.status(204).end();
    }) satisfies ComId,

    listarProdutos: (async (req, res) => {
      res.json(await service.listarProdutos(filtroProdutosSchema.parse(req.query)));
    }) satisfies RequestHandler,

    buscarProduto: (async (req, res) => {
      res.json(await service.buscarProduto(req.params.id));
    }) satisfies ComId,

    criarProduto: (async (req, res) => {
      res.status(201).json(await service.criarProduto(produtoSchema.parse(req.body)));
    }) satisfies RequestHandler,

    atualizarProduto: (async (req, res) => {
      res.json(
        await service.atualizarProduto(req.params.id, atualizarProdutoSchema.parse(req.body)),
      );
    }) satisfies ComId,

    alterarDisponibilidade: (async (req, res) => {
      const { disponivel } = disponibilidadeSchema.parse(req.body);
      res.json(await service.alterarDisponibilidade(req.params.id, disponivel));
    }) satisfies ComId,

    excluirProduto: (async (req, res) => {
      await service.excluirProduto(req.params.id);
      res.status(204).end();
    }) satisfies ComId,

    cardapioDaMesa: (async (req, res) => {
      res.json(await service.cardapioDaMesa(req.params.token));
    }) satisfies RequestHandler<{ token: string }>,
  };
}
