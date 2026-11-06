import type { UsuarioAutenticado } from '../modules/auth/auth.service';

declare global {
  namespace Express {
    interface Request {
      /** Funcionário autenticado, preenchido pelo middleware `autenticar`. */
      usuario?: UsuarioAutenticado;
    }
  }
}

export {};
