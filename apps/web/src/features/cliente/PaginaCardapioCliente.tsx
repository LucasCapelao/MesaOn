import { StatusComanda } from '@mesaon/shared';
import { Link } from 'react-router';
import { Carregando } from '../../components/Carregando';
import { mensagemDeErro } from '../../lib/erros';
import { formatarCentavos } from '../../lib/moeda';
import { BarraCarrinho } from './BarraCarrinho';
import { CabecalhoMesa } from './CabecalhoMesa';
import { useChamadoAberto } from './chamado';
import { useCardapio, useChamarGarcom } from './consultas';
import { useMesa } from './contextoMesa';
import { BotaoMesa } from './TelaAviso';

// UC02 — Consultar cardápio (RF02)
export function PaginaCardapioCliente() {
  const { token, comandaStatus } = useMesa();
  const cardapio = useCardapio(token);
  const chamar = useChamarGarcom(token);
  const { chamadoAbertoId, definirChamadoAberto } = useChamadoAberto();

  return (
    <div className="min-h-dvh bg-white pb-28 text-tinta">
      <CabecalhoMesa
        acao={
          <div className="flex items-center text-sm whitespace-nowrap">
            <button
              type="button"
              disabled={chamadoAbertoId !== null || chamar.isPending}
              onClick={() =>
                chamar.mutate(undefined, { onSuccess: (c) => definirChamadoAberto(c.id) })
              }
              className="rounded-lg px-1.5 py-1 font-medium text-mesa-700 disabled:text-tinta-suave"
            >
              {chamadoAbertoId ? 'Garçom chamado' : 'Chamar garçom'}
            </button>
            <Link to="pedidos" className="rounded-lg px-1.5 py-1 font-medium text-mesa-700">
              Pedidos
            </Link>
            <Link to="conta" className="rounded-lg px-1.5 py-1 font-medium text-mesa-700">
              Conta
            </Link>
          </div>
        }
      />

      {chamadoAbertoId && (
        <p role="status" className="bg-mesa-50 px-4 py-3 text-sm text-mesa-800">
          Garçom chamado. Ele já vai até a sua mesa.
        </p>
      )}
      {chamar.error && (
        <p role="alert" className="bg-red-50 px-4 py-3 text-sm text-red-800">
          {mensagemDeErro(chamar.error)}
        </p>
      )}

      {comandaStatus === StatusComanda.FECHAMENTO_SOLICITADO && (
        <p role="status" className="bg-mesa-50 px-4 py-3 text-sm text-mesa-800">
          Conta pedida: o garçom está a caminho. Não é possível fazer novos pedidos.
        </p>
      )}

      {cardapio.isPending ? (
        <Carregando texto="Carregando o cardápio…" />
      ) : cardapio.error ? (
        <div className="flex flex-col gap-3 p-4">
          <p role="alert">{mensagemDeErro(cardapio.error)}</p>
          <BotaoMesa onClick={() => cardapio.refetch()}>Tentar de novo</BotaoMesa>
        </div>
      ) : (
        <>
          <nav
            aria-label="Categorias"
            className="sticky top-[57px] z-10 flex gap-2 overflow-x-auto border-b border-stone-100 bg-white px-4 py-2"
          >
            {cardapio.data.categorias.map((c) => (
              <a
                key={c.id}
                href={`#categoria-${c.id}`}
                className="shrink-0 rounded-full border border-mesa-100 bg-mesa-50 px-4 py-1.5 text-sm font-medium text-mesa-800"
              >
                {c.nome}
              </a>
            ))}
          </nav>

          <main className="mx-auto flex max-w-xl flex-col gap-8 px-4 py-6">
            {cardapio.data.categorias.map((categoria) => (
              <section
                key={categoria.id}
                id={`categoria-${categoria.id}`}
                aria-labelledby={`titulo-${categoria.id}`}
                className="scroll-mt-28"
              >
                <h2 id={`titulo-${categoria.id}`} className="mb-2 text-xl font-bold">
                  {categoria.nome}
                </h2>
                <ul className="divide-y divide-stone-100">
                  {categoria.produtos.map((produto) => (
                    <li key={produto.id}>
                      <Link
                        to={`item/${produto.id}`}
                        className="flex gap-3 py-4"
                        aria-label={`${produto.nome}, ${formatarCentavos(produto.precoCentavos)}${
                          produto.disponivel ? '' : ', indisponível'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          {/* Nome e preço ligados por pontilhado, como num cardápio impresso. */}
                          <p className="flex items-baseline gap-2">
                            <span
                              className={`font-semibold ${produto.disponivel ? '' : 'text-tinta-suave'}`}
                            >
                              {produto.nome}
                            </span>
                            <span
                              aria-hidden
                              className="mb-1 flex-1 border-b-2 border-dotted border-stone-300"
                            />
                            <span
                              className={`font-semibold tabular-nums ${produto.disponivel ? 'text-mesa-700' : 'text-tinta-suave line-through'}`}
                            >
                              {formatarCentavos(produto.precoCentavos)}
                            </span>
                          </p>
                          {produto.descricao && (
                            <p className="mt-1 line-clamp-2 text-sm text-tinta-suave">
                              {produto.descricao}
                            </p>
                          )}
                          {!produto.disponivel && (
                            <p className="mt-1 text-sm font-medium text-tinta-suave">
                              Indisponível no momento
                            </p>
                          )}
                        </div>
                        {produto.fotoUrl && (
                          <img
                            src={produto.fotoUrl}
                            alt=""
                            loading="lazy"
                            className={`size-20 shrink-0 rounded-xl object-cover ${produto.disponivel ? '' : 'grayscale'}`}
                          />
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </main>
        </>
      )}
      <BarraCarrinho />
    </div>
  );
}
