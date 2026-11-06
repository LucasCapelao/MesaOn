import type { Perfil } from '@mesaon/shared';
import type { RequestHandler } from 'express';
import { NaoAutorizado } from '../errors';
import type { AuthService } from '../modules/auth/auth.service';

export function criarMiddlewaresAutenticacao(authService: AuthService) {
  /** Exige um JWT válido de funcionário ativo e preenche `req.usuario`. */
  const autenticar: RequestHandler = async (req, _res, next) => {
    const cabecalho = req.headers.authorization;
    if (!cabecalho?.startsWith('Bearer ')) {
      throw NaoAutorizado.naoAutenticado();
    }
    req.usuario = await authService.validarToken(cabecalho.slice('Bearer '.length).trim());
    next();
  };

  /** Autentica e exige um dos perfis informados (RNF07). */
  function exigirPerfil(...perfis: [Perfil, ...Perfil[]]): RequestHandler[] {
    const verificarPerfil: RequestHandler = (req, _res, next) => {
      if (!req.usuario || !perfis.includes(req.usuario.perfil)) {
        throw NaoAutorizado.semPermissao();
      }
      next();
    };
    return [autenticar, verificarPerfil];
  }

  return { autenticar, exigirPerfil };
}

export type MiddlewaresAutenticacao = ReturnType<typeof criarMiddlewaresAutenticacao>;
