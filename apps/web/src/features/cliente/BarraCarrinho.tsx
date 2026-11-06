import { Link } from 'react-router';
import { formatarCentavos } from '../../lib/moeda';
import { quantidadeTotal, subtotal } from './carrinho/carrinho';
import { useCarrinho } from './carrinho/contexto';

/** Barra fixa no rodapé do cardápio com o resumo do carrinho (UC04, passo 4). */
export function BarraCarrinho() {
  const { itens } = useCarrinho();
  if (itens.length === 0) return null;
  const quantidade = quantidadeTotal(itens);

  return (
    <div className="fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <Link
        to="carrinho"
        className="mx-auto flex max-w-xl items-center justify-between rounded-xl bg-mesa-700 px-5 py-3 font-semibold text-white hover:bg-mesa-800"
      >
        <span>
          Ver carrinho{' '}
          <span className="font-normal opacity-90">
            ({quantidade} {quantidade === 1 ? 'item' : 'itens'})
          </span>
        </span>
        <span>{formatarCentavos(subtotal(itens))}</span>
      </Link>
    </div>
  );
}
