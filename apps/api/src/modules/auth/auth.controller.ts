import { loginSchema } from '@mesaon/shared';
import type { RequestHandler } from 'express';
import { usuarioLogado } from '../../middlewares/usuarioLogado';
import type { AuthService } from './auth.service';

export function criarAuthController(authService: AuthService) {
  const login: RequestHandler = async (req, res) => {
    const dados = loginSchema.parse(req.body);
    res.json(await authService.login(dados));
  };

  const me: RequestHandler = async (req, res) => {
    res.json(await authService.usuarioAtual(usuarioLogado(req).id));
  };

  return { login, me };
}
