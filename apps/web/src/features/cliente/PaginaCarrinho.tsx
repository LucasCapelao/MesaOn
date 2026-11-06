import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ErroApi } from '../../lib/api';
import { formatarCentavos } from '../../lib/moeda';
import {
  paraItensDoPedido,
  precoUnitario,
  resumoPersonalizacao,
  subtotal,
  totalDaLinha,
} from './carrinho/carrinho';
import { useCarrinho } from './carrinho/contexto';
import { CabecalhoMesa } from './CabecalhoMesa';
import { chavesMesa, useEnviarPedido } from './consultas';
import { useMesa } from './contextoMesa';
import { SeletorQuantidade } from './SeletorQuantidade';
import { BotaoMesa } from './TelaAviso';

// UC04, passos 6–10 (RF05, RF06) e fluxos A1, E1, E2, E3
export function PaginaCarrinho() {
  const { token } = useMesa();
  const { itens, despachar } = useCarrinho();
  const enviar = useEnviarPedido(token);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [aviso, setAviso] = useState<string>();

  async function confirmarPedido() {
    setAviso(undefined);
    const enviados = itens;
    try {
      await enviar.mutateAsync(paraItensDoPedido(enviados));
      despachar({ tipo: 'limpar' });
      navigate('../pedidos', { relative: 'path', state: { pedidoEnviado: true } });
    } catch (erro) {
      if (erro instanceof ErroApi && erro.codigo === 'ITEM_INDISPONIVEL') {
        // E2: tira do carrinho os itens apontados pela API (pela posição) e atualiza o cardápio.
        const chaves = Object.keys(erro.campos).flatMap((campo) => {
          const indice = Number(campo.split('.')[1]);
          const item = enviados[indice];
          return item ? [item.chave] : [];
        });
        despachar({ tipo: 'removerVarios', chaves });
        setAviso(`${erro.message} Removemos do carrinho; confira e envie de novo.`);
        void queryClient.invalidateQueries({ queryKey: chavesMesa.cardapio(token) });
      } else if (erro instanceof ErroApi && erro.codigo === 'PERSONALIZACAO_INVALIDA') {
        setAviso(erro.message);
        void queryClient.invalidateQueries({ queryKey: chavesMesa.cardapio(token) });
      } else if (erro instanceof ErroApi && erro.codigo === 'PEDIDO_NAO_PERMITIDO') {
        setAviso(erro.message); // E1 (RN04)
      } else {
        setAviso('Não foi possível enviar o pedido. Seu carrinho foi mantido; tente novamente.'); // E3
      }
    }
  }

  return (
    <div className="min-h-dvh bg-white pb-32 text-tinta">
      <CabecalhoMesa voltar=".." />
      <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-5">
        <h1 className="text-2xl font-bold">Seu pedido</h1>
        {aviso && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {aviso}
          </p>
        )}

        {itens.length === 0 ? (
          <div className="flex flex-col gap-3">
            <p className="text-tinta-suave">Seu carrinho está vazio.</p>
            <Link to=".." relative="path" className="font-semibold text-mesa-700">
              Ver o cardápio
            </Link>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-stone-100">
              {itens.map((item) => {
                const resumo = resumoPersonalizacao(item);
                return (
                  <li key={item.chave} className="flex flex-col gap-3 py-4">
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold">{item.nome}</p>
                        {resumo && <p className="text-sm text-tinta-suave">{resumo}</p>}
                        {item.observacao.trim() && (
                          <p className="text-sm italic text-tinta-suave">
                            “{item.observacao.trim()}”
                          </p>
                        )}
                        <p className="text-sm text-tinta-suave">
                          {formatarCentavos(precoUnitario(item))} cada
                        </p>
                      </div>
                      <p className="shrink-0 font-semibold tabular-nums">
                        {formatarCentavos(totalDaLinha(item))}
                      </p>
                    </div>
                    <div className="flex items-center justify-between">
                      <SeletorQuantidade
                        valor={item.quantidade}
                        rotulo={`Quantidade de ${item.nome}`}
                        aoMudar={(quantidade) =>
                          despachar({ tipo: 'quantidade', chave: item.chave, quantidade })
                        }
                      />
                      <button
                        type="button"
                        onClick={() => despachar({ tipo: 'remover', chave: item.chave })}
                        className="rounded-lg px-3 py-2 text-sm font-medium text-red-700"
                      >
                        Remover
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="flex justify-between border-t border-stone-200 pt-4 text-lg font-bold">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatarCentavos(subtotal(itens))}</span>
            </p>
            <p className="text-sm text-tinta-suave">A taxa de serviço aparece na conta.</p>
          </>
        )}
      </main>

      {itens.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t border-stone-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <BotaoMesa
            onClick={confirmarPedido}
            disabled={enviar.isPending}
            className="mx-auto block w-full max-w-xl"
          >
            {enviar.isPending ? 'Enviando…' : 'Enviar pedido'}
          </BotaoMesa>
        </div>
      )}
    </div>
  );
}
