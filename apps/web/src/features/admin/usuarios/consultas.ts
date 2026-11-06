import type { AtualizarUsuarioDTO, CriarUsuarioDTO, UsuarioDTO } from '@mesaon/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api';

const CHAVE = ['admin', 'usuarios'] as const;

export function useUsuarios() {
  return useQuery({ queryKey: CHAVE, queryFn: () => api<UsuarioDTO[]>('/admin/usuarios') });
}

type EntradaSalvar =
  { id: string; dados: AtualizarUsuarioDTO } | { id?: undefined; dados: CriarUsuarioDTO };

export function useSalvarUsuario() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entrada: EntradaSalvar) =>
      entrada.id
        ? api<UsuarioDTO>(`/admin/usuarios/${entrada.id}`, {
            metodo: 'PATCH',
            corpo: entrada.dados,
          })
        : api<UsuarioDTO>('/admin/usuarios', { metodo: 'POST', corpo: entrada.dados }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}

/** Desativar usa DELETE (exclusão lógica); reativar usa PATCH { ativo: true }. */
export function useAlterarAtivo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      if (ativo) await api(`/admin/usuarios/${id}`, { metodo: 'PATCH', corpo: { ativo: true } });
      else await api(`/admin/usuarios/${id}`, { metodo: 'DELETE' });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}
