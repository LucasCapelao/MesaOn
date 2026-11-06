import type { FilaPreparoDTO, ItemPreparoDTO, SetorPreparo } from '@mesaon/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

export const CHAVE_PREPARO = ['preparo'] as const;

/**
 * Fila do setor. Quem não recebe os eventos daquele setor (a aba "de consulta", UC09-A1)
 * atualiza a cada 15 s.
 */
export function useFilaPreparo(setor: SetorPreparo, recebeEventos: boolean) {
  return useQuery({
    queryKey: [...CHAVE_PREPARO, setor],
    queryFn: () => api<FilaPreparoDTO>(`/preparo/itens?setor=${setor}`),
    refetchInterval: recebeEventos ? false : 15_000,
  });
}

export function useAvancarStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'EM_PREPARO' | 'PRONTO' }) =>
      api<ItemPreparoDTO>(`/itens/${id}/status`, { metodo: 'PATCH', corpo: { status } }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: CHAVE_PREPARO }),
  });
}
