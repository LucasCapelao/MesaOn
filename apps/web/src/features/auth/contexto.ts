import type { LoginDTO, UsuarioDTO } from '@mesaon/shared';
import { createContext } from 'react';

export interface ContextoAuth {
  usuario: UsuarioDTO | null;
  carregando: boolean;
  entrar(dados: LoginDTO): Promise<UsuarioDTO>;
  sair(): void;
}

export const AuthContext = createContext<ContextoAuth | null>(null);

export const CHAVE_ME = ['auth', 'me'] as const;
