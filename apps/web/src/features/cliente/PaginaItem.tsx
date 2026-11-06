import { StatusComanda, calcularPrecoUnitario } from '@mesaon/shared';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Carregando } from '../../components/Carregando';
import { formatarCentavos } from '../../lib/moeda';
import { CabecalhoMesa } from './CabecalhoMesa';
import { useCarrinho } from './carrinho/contexto';
import { useCardapio } from './consultas';
import { useMesa } from './contextoMesa';
import { SeletorQuantidade } from './SeletorQuantidade';
import { BotaoMesa } from './TelaAviso';

// UC04, passos 2–3, com a extensão UC03 — Personalizar item (RF03, RF04)
export function PaginaItem() {
  const { produtoId } = useParams();
  const { token, comandaStatus } = useMesa();
  const { despachar } = useCarrinho();
  const navigate = useNavigate();
  const cardapio = useCardapio(token);

  const [quantidade, setQuantidade] = useState(1);
  const [personalizando, setPersonalizando] = useState(false);
  const [removidos, setRemovidos] = useState<string[]>([]);
  const [adicionaisIds, setAdicionaisIds] = useState<string[]>([]);
  const [observacao, setObservacao] = useState('');

  if (cardapio.isPending) return <Carregando />;
  const produto = cardapio.data?.categorias
    .flatMap((c) => c.produtos)
    .find((p) => p.id === produtoId);

  if (!produto) {
    return (
      <div className="min-h-dvh bg-white text-tinta">
        <CabecalhoMesa voltar=".." />
        <p className="p-4">Este item não está mais no cardápio.</p>
      </div>
    );
  }

  const removiveis = produto.ingredientes.filter((i) => i.removivel);
  const podePersonalizar = removiveis.length > 0 || produto.adicionais.length > 0;
  const adicionais = produto.adicionais.filter((a) => adicionaisIds.includes(a.id));
  const precoUnitario = calcularPrecoUnitario(produto.precoCentavos, adicionais);
  const aceitaPedidos = comandaStatus === StatusComanda.ABERTA;

  const alternar = (lista: string[], valor: string) =>
    lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor];

  function adicionar() {
    if (!produto) return;
    despachar({
      tipo: 'adicionar',
      item: {
        produtoId: produto.id,
        nome: produto.nome,
        precoBaseCentavos: produto.precoCentavos,
        quantidade,
        removidos,
        adicionais,
        observacao,
      },
    });
    navigate('..');
  }

  return (
    <div className="min-h-dvh bg-white pb-32 text-tinta">
      <CabecalhoMesa voltar=".." />
      {produto.fotoUrl && (
        <img src={produto.fotoUrl} alt="" className="aspect-[4/3] w-full object-cover" />
      )}
      <main className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-5">
        <div>
          <h1 className="text-2xl font-bold">{produto.nome}</h1>
          <p className="mt-1 text-lg font-semibold tabular-nums text-mesa-700">
            {formatarCentavos(produto.precoCentavos)}
          </p>
          {produto.descricao && <p className="mt-2 text-tinta-suave">{produto.descricao}</p>}
          {produto.ingredientes.length > 0 && (
            <p className="mt-2 text-sm text-tinta-suave">
              Ingredientes: {produto.ingredientes.map((i) => i.nome).join(', ')}.
            </p>
          )}
        </div>

        {!produto.disponivel ? (
          <p
            role="status"
            className="rounded-xl bg-stone-100 px-4 py-3 font-medium text-tinta-suave"
          >
            Este item está indisponível no momento.
          </p>
        ) : !aceitaPedidos ? (
          <p role="status" className="rounded-xl bg-mesa-50 px-4 py-3 text-mesa-800">
            A conta desta mesa está em fechamento. Não é possível fazer novos pedidos.
          </p>
        ) : (
          <>
            {podePersonalizar && !personalizando && (
              <button
                type="button"
                onClick={() => setPersonalizando(true)}
                className="self-start rounded-xl border border-mesa-100 px-4 py-2 font-semibold text-mesa-700"
              >
                Personalizar
              </button>
            )}

            {personalizando && (
              <div className="flex flex-col gap-5">
                {removiveis.length > 0 && (
                  <fieldset className="flex flex-col gap-2">
                    <legend className="mb-1 font-semibold">Retirar ingredientes</legend>
                    {removiveis.map((ingrediente) => (
                      <label key={ingrediente.id} className="flex items-center gap-3 py-1">
                        <input
                          type="checkbox"
                          className="size-5 accent-mesa-700"
                          checked={removidos.includes(ingrediente.nome)}
                          onChange={() => setRemovidos((l) => alternar(l, ingrediente.nome))}
                        />
                        Sem {ingrediente.nome.toLocaleLowerCase('pt-BR')}
                      </label>
                    ))}
                  </fieldset>
                )}
                {produto.adicionais.length > 0 && (
                  <fieldset className="flex flex-col gap-2">
                    <legend className="mb-1 font-semibold">Adicionais</legend>
                    {produto.adicionais.map((adicional) => (
                      <label key={adicional.id} className="flex items-center gap-3 py-1">
                        <input
                          type="checkbox"
                          className="size-5 accent-mesa-700"
                          checked={adicionaisIds.includes(adicional.id)}
                          onChange={() => setAdicionaisIds((l) => alternar(l, adicional.id))}
                        />
                        <span className="flex-1">{adicional.nome}</span>
                        <span className="tabular-nums text-tinta-suave">
                          + {formatarCentavos(adicional.precoCentavos)}
                        </span>
                      </label>
                    ))}
                  </fieldset>
                )}
                <div className="flex flex-col gap-1">
                  <label htmlFor="observacao" className="font-semibold">
                    Observação
                  </label>
                  <textarea
                    id="observacao"
                    rows={2}
                    maxLength={200}
                    value={observacao}
                    onChange={(e) => setObservacao(e.target.value)}
                    placeholder="Ex.: carne ao ponto"
                    className="rounded-xl border border-stone-300 px-4 py-3 text-base"
                  />
                </div>
              </div>
            )}

            <SeletorQuantidade valor={quantidade} aoMudar={setQuantidade} rotulo="Quantidade" />
          </>
        )}
      </main>

      {produto.disponivel && aceitaPedidos && (
        <div className="fixed inset-x-0 bottom-0 border-t border-stone-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <BotaoMesa onClick={adicionar} className="mx-auto flex w-full max-w-xl justify-between">
            <span>Adicionar ao carrinho</span>
            <span className="tabular-nums">{formatarCentavos(precoUnitario * quantidade)}</span>
          </BotaoMesa>
        </div>
      )}
    </div>
  );
}
