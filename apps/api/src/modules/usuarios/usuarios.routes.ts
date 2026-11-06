import { Perfil } from '@mesaon/shared';
import { Router } from 'express';
import type { MiddlewaresAutenticacao } from '../../middlewares/autenticacao';
import { criarUsuariosController } from './usuarios.controller';
import type { UsuariosService } from './usuarios.service';

// UC19 — /api/admin/usuarios (somente ADMIN)
export function criarUsuariosRoutes(
  usuariosService: UsuariosService,
  { exigirPerfil }: MiddlewaresAutenticacao,
) {
  const controller = criarUsuariosController(usuariosService);
  const router = Router();

  router.use(exigirPerfil(Perfil.ADMIN));
  router.get('/', controller.listar);
  router.get('/:id', controller.buscar);
  router.post('/', controller.criar);
  router.patch('/:id', controller.atualizar);
  router.delete('/:id', controller.desativar);

  return router;
}
