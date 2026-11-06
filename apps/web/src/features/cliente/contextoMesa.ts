import type { StatusComanda } from '@mesaon/shared';
import { createContext, useContext } from 'react';

export interface DadosMesa {
  token: string;
  mesaNumero: number;
  comandaStatus: StatusComanda;
}

export const MesaContext = createContext<DadosMesa | null>(null);

export function useMesa() {
  const contexto = useContext(MesaContext);
  if (!contexto) throw new Error('useMesa precisa estar dentro de <LayoutMesa>.');
  return contexto;
}
