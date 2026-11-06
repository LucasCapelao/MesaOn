import type { ChamadoDTO, ItemPreparoDTO, MesaResumoDTO, PainelGarcomDTO } from '@mesaon/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

export const CHAVE_PAINEL_GARCOM = ['garcom', 'painel'] as const;
export const CHAVE_MAPA_MESAS = ['mesas', 'mapa'] as const;

export function usePainelGarcom() {
  return useQuery({
    queryKey: CHAVE_PAINEL_GARCOM,
    queryFn: () => api<PainelGarcomDTO>('/garcom/painel'),
  });
}

export function useMapaMesas() {
  return useQuery({ queryKey: CHAVE_MAPA_MESAS, queryFn: () => api<MesaResumoDTO[]>('/mesas') });
}

function useAcaoDoPainel<T>(executar: (id: string) => Promise<T>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: executar,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: CHAVE_PAINEL_GARCOM }),
        queryClient.invalidateQueries({ queryKey: CHAVE_MAPA_MESAS }),
      ]),
  });
}

/** UC11 — Atender chamado. */
export const useAtenderChamado = () =>
  useAcaoDoPainel((id) => api<ChamadoDTO>(`/chamados/${id}/atender`, { metodo: 'PATCH' }));

/** UC12 — Confirmar entrega. */
export const useEntregarItem = () =>
  useAcaoDoPainel((id) => api<ItemPreparoDTO>(`/itens/${id}/entregar`, { metodo: 'PATCH' }));
