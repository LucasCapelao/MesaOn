import { createContext, useContext, type Dispatch } from 'react';
import type { AcaoCarrinho, ItemCarrinho } from './carrinho';

export const CarrinhoContext = createContext<{
  itens: ItemCarrinho[];
  despachar: Dispatch<AcaoCarrinho>;
} | null>(null);

export function useCarrinho() {
  const contexto = useContext(CarrinhoContext);
  if (!contexto) throw new Error('useCarrinho precisa estar dentro de <CarrinhoProvider>.');
  return contexto;
}
