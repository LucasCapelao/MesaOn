import { QUANTIDADE_MAXIMA } from './carrinho/carrinho';

export function SeletorQuantidade({
  valor,
  aoMudar,
  rotulo,
}: {
  valor: number;
  aoMudar(valor: number): void;
  rotulo: string;
}) {
  const botao =
    'flex size-10 items-center justify-center rounded-full border border-mesa-100 text-xl font-semibold text-mesa-700 disabled:opacity-40';
  return (
    <div className="flex items-center gap-3" role="group" aria-label={rotulo}>
      <button
        type="button"
        className={botao}
        onClick={() => aoMudar(valor - 1)}
        disabled={valor <= 1}
        aria-label="Diminuir quantidade"
      >
        −
      </button>
      <span className="min-w-6 text-center text-lg font-semibold tabular-nums" aria-live="polite">
        {valor}
      </span>
      <button
        type="button"
        className={botao}
        onClick={() => aoMudar(valor + 1)}
        disabled={valor >= QUANTIDADE_MAXIMA}
        aria-label="Aumentar quantidade"
      >
        +
      </button>
    </div>
  );
}
