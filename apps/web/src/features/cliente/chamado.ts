import { createContext, useContext } from 'react';

/** Chamado de garçom aberto pelo cliente nesta sessão (UC06), até o garçom atender (RN08). */
export const ChamadoContext = createContext<{
  chamadoAbertoId: string | null;
  definirChamadoAberto(id: string | null): void;
} | null>(null);

export function useChamadoAberto() {
  const contexto = useContext(ChamadoContext);
  if (!contexto) throw new Error('useChamadoAberto precisa estar dentro de <LayoutMesa>.');
  return contexto;
}
