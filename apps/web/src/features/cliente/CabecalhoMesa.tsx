import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useMesa } from './contextoMesa';

/** Cabeçalho fixo das telas do cliente: número da mesa e um link de navegação. */
export function CabecalhoMesa({ voltar, acao }: { voltar?: string; acao?: ReactNode }) {
  const { mesaNumero } = useMesa();
  return (
    <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-stone-200 bg-white/95 px-4 py-3 backdrop-blur">
      {voltar ? (
        <Link to={voltar} className="-ml-2 rounded-lg px-2 py-1 font-medium text-mesa-700">
          ← Voltar
        </Link>
      ) : (
        <p className="shrink-0 text-lg font-bold whitespace-nowrap text-tinta">Mesa {mesaNumero}</p>
      )}
      {acao}
    </header>
  );
}
