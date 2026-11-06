import type { CriarReservaDTO, ReservaDTO } from '@mesaon/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { CHAVE_MAPA_MESAS } from '../salao/consultas';

export const CHAVE_RESERVAS = ['reservas'] as const;

/** UC16 — reservas do dia. Recarrega a cada minuto: a rotina do RN12 expira reservas. */
export function useReservasDoDia(data: string) {
  return useQuery({
    queryKey: [...CHAVE_RESERVAS, data],
    queryFn: () => api<ReservaDTO[]>(`/reservas?data=${data}`),
    refetchInterval: 60_000,
  });
}

function useAcaoDeReserva<E, T>(executar: (entrada: E) => Promise<T>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: executar,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: CHAVE_RESERVAS }),
        queryClient.invalidateQueries({ queryKey: CHAVE_MAPA_MESAS }),
      ]),
  });
}

/** RF24 */
export const useCriarReserva = () =>
  useAcaoDeReserva((dados: CriarReservaDTO) =>
    api<ReservaDTO>('/reservas', { metodo: 'POST', corpo: dados }),
  );

/** RF25 */
export const useCancelarReserva = () =>
  useAcaoDeReserva((id: string) =>
    api<ReservaDTO>(`/reservas/${encodeURIComponent(id)}/cancelar`, { metodo: 'PATCH' }),
  );
