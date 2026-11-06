import type { LoginDTO, LoginRespostaDTO, UsuarioDTO } from '@mesaon/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, definirAoPerderSessao } from '../../lib/api';
import { lerToken, salvarToken } from '../../lib/sessao';
import { AuthContext, CHAVE_ME, type ContextoAuth } from './contexto';

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [temToken, setTemToken] = useState(() => lerToken() !== null);

  const { data: usuario, isPending } = useQuery({
    queryKey: CHAVE_ME,
    queryFn: () => api<UsuarioDTO>('/auth/me'),
    enabled: temToken,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const sair = useCallback(() => {
    salvarToken(null);
    setTemToken(false);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    definirAoPerderSessao(sair);
    return () => definirAoPerderSessao(undefined);
  }, [sair]);

  const entrar = useCallback(
    async (dados: LoginDTO) => {
      const resposta = await api<LoginRespostaDTO>('/auth/login', { metodo: 'POST', corpo: dados });
      salvarToken(resposta.token);
      queryClient.setQueryData(CHAVE_ME, resposta.usuario);
      setTemToken(true);
      return resposta.usuario;
    },
    [queryClient],
  );

  const valor = useMemo<ContextoAuth>(
    () => ({
      usuario: temToken ? (usuario ?? null) : null,
      carregando: temToken && isPending,
      entrar,
      sair,
    }),
    [temToken, usuario, isPending, entrar, sair],
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}
