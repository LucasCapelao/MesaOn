import { Router } from 'express';
import type { MiddlewaresAutenticacao } from '../../middlewares/autenticacao';
import { criarAuthController } from './auth.controller';
import type { AuthService } from './auth.service';

// UC20 — /api/auth
export function criarAuthRoutes(authService: AuthService, { autenticar }: MiddlewaresAutenticacao) {
  const controller = criarAuthController(authService);
  const router = Router();

  router.post('/login', controller.login);
  router.get('/me', autenticar, controller.me);

  return router;
}
