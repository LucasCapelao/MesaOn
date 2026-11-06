import type { Perfil, UsuarioDTO } from '@mesaon/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { Rotas } from '../app/Rotas';
import { AuthProvider } from '../features/auth/AuthProvider';
import { salvarToken } from '../lib/sessao';

type Resposta = { status: number; corpo?: unknown };
type Manipulador = (init: RequestInit | undefined) => Resposta;

/** Substitui o fetch global; as chaves são "MÉTODO /caminho". */
export function simularApi(rotas: Record<string, Manipulador | Resposta>) {
  const fetchFalso = vi.fn(async (url: string, init?: RequestInit) => {
    const chave = `${init?.method ?? 'GET'} ${url}`;
    const rota = rotas[chave];
    if (!rota) throw new Error(`Rota não simulada: ${chave}`);
    const { status, corpo } = typeof rota === 'function' ? rota(init) : rota;
    return new Response(corpo === undefined ? null : JSON.stringify(corpo), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchFalso);
  return fetchFalso;
}

export function usuarioFalso(perfil: Perfil, dados: Partial<UsuarioDTO> = {}): UsuarioDTO {
  return {
    id: `id-${perfil.toLowerCase()}`,
    nome: `Fulano ${perfil}`,
    email: `${perfil.toLowerCase()}@mesaon.local`,
    perfil,
    ativo: true,
    criadoEm: '2026-01-01T12:00:00.000Z',
    ...dados,
  };
}

/** Simula uma sessão já aberta (token salvo e /auth/me respondendo com o usuário). */
export function logarComo(
  usuario: UsuarioDTO,
  outrasRotas: Record<string, Manipulador | Resposta> = {},
) {
  salvarToken('token-falso');
  return simularApi({ 'GET /api/auth/me': { status: 200, corpo: usuario }, ...outrasRotas });
}

export function renderizarApp(caminho: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={[caminho]}>
          <Rotas />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}
