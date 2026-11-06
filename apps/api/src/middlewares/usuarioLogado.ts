import type { Request } from 'express';
import { NaoAutorizado } from '../errors';
import type { UsuarioAutenticado } from '../modules/auth/auth.service';

/** Usuário preenchido por `autenticar`; falha se a rota não passou pelo middleware. */
export function usuarioLogado(req: Request): UsuarioAutenticado {
  if (!req.usuario) throw NaoAutorizado.naoAutenticado();
  return req.usuario;
}
