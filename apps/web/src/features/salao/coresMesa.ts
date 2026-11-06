import type { StatusMesa } from '@mesaon/shared';

/** Cor de cada status no mapa de mesas (garçom e recepção). */
export const COR_MESA: Record<StatusMesa, string> = {
  LIVRE: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  RESERVADA: 'bg-sky-50 text-sky-800 ring-sky-200',
  OCUPADA: 'bg-stone-100 text-stone-800 ring-stone-200',
  AGUARDANDO_ATENDIMENTO: 'bg-amber-100 text-amber-900 ring-amber-300',
  AGUARDANDO_LIMPEZA: 'bg-red-50 text-red-800 ring-red-200',
};
