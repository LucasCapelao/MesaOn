import { atualizarUsuarioSchema, criarUsuarioSchema } from '@mesaon/shared';
import type { RequestHandler } from 'express';
import { usuarioLogado } from '../../middlewares/usuarioLogado';
import type { UsuariosService } from './usuarios.service';

type HandlerComId = RequestHandler<{ id: string }>;

export function criarUsuariosController(usuariosService: UsuariosService) {
  const listar: RequestHandler = async (_req, res) => {
    res.json(await usuariosService.listar());
  };

  const buscar: HandlerComId = async (req, res) => {
    res.json(await usuariosService.buscar(req.params.id));
  };

  const criar: RequestHandler = async (req, res) => {
    const dados = criarUsuarioSchema.parse(req.body);
    res.status(201).json(await usuariosService.criar(dados));
  };

  const atualizar: HandlerComId = async (req, res) => {
    const dados = atualizarUsuarioSchema.parse(req.body);
    res.json(await usuariosService.atualizar(req.params.id, dados, usuarioLogado(req).id));
  };

  const desativar: HandlerComId = async (req, res) => {
    await usuariosService.desativar(req.params.id, usuarioLogado(req).id);
    res.status(204).end();
  };

  return { listar, buscar, criar, atualizar, desativar };
}
