import { useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { reduzirCarrinho, type ItemCarrinho } from './carrinho';
import { CarrinhoContext } from './contexto';

const chaveStorage = (token: string) => `mesaon:carrinho:${token}`;

function lerCarrinhoSalvo(token: string): ItemCarrinho[] {
  try {
    const salvo = localStorage.getItem(chaveStorage(token));
    const itens: unknown = salvo ? JSON.parse(salvo) : [];
    return Array.isArray(itens) ? (itens as ItemCarrinho[]) : [];
  } catch {
    return [];
  }
}

/** Carrinho por mesa, salvo no navegador para sobreviver a recarregar a página ou a uma falha de envio (UC04-E3). */
export function CarrinhoProvider({ token, children }: { token: string; children: ReactNode }) {
  const [itens, despachar] = useReducer(reduzirCarrinho, token, lerCarrinhoSalvo);

  useEffect(() => {
    try {
      if (itens.length > 0) localStorage.setItem(chaveStorage(token), JSON.stringify(itens));
      else localStorage.removeItem(chaveStorage(token));
    } catch {
      // sem storage, o carrinho vive só na memória
    }
  }, [token, itens]);

  const valor = useMemo(() => ({ itens, despachar }), [itens]);
  return <CarrinhoContext.Provider value={valor}>{children}</CarrinhoContext.Provider>;
}
