import type { FiltroMesasDTO, MesaResumoDTO } from '@mesaon/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';

/** Prefixo de todas as consultas do mapa; `mesa:status` invalida por ele. */
export const CHAVE_MAPA_MESAS = ['mesas', 'mapa'] as const;

/** UC15 — mapa de mesas ativas, com filtros por status e capacidade (RF22, RF23). */
export function useMapaMesas(filtro: FiltroMesasDTO = {}) {
  const parametros = new URLSearchParams();
  if (filtro.status) parametros.set('status', filtro.status);
  if (filtro.capacidadeMin) parametros.set('capacidadeMin', String(filtro.capacidadeMin));
  const consulta = parametros.size > 0 ? `?${parametros}` : '';

  return useQuery({
    queryKey: [...CHAVE_MAPA_MESAS, filtro],
    queryFn: () => api<MesaResumoDTO[]>(`/mesas${consulta}`),
    placeholderData: keepPreviousData, // trocar o filtro não pisca a tela
  });
}
