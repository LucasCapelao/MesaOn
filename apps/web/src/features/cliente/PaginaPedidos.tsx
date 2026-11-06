import {
  ROTULO_STATUS_ITEM,
  StatusItem,
  podeTransicionarItem,
  type ItemPedidoDTO,
} from '@mesaon/shared';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Carregando } from '../../components/Carregando';
import { mensagemDeErro } from '../../lib/erros';
import { resumoPersonalizacao } from './carrinho/carrinho';
import { CabecalhoMesa } from './CabecalhoMesa';
import { useCancelarItem, usePedidos } from './consultas';
import { useMesa } from './contextoMesa';

const COR_STATUS: Record<StatusItem, string> = {
  RECEBIDO: 'bg-stone-100 text-stone-700',
  EM_PREPARO: 'bg-amber-100 text-amber-900',
  PRONTO: 'bg-mesa-100 text-mesa-800',
  ENTREGUE: 'bg-mesa-700 text-white',
  CANCELADO: 'bg-stone-100 text-stone-500 line-through',
};

const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

// UC04 passo 10 / UC05 — acompanhar os pedidos da mesa (RF07)
export function PaginaPedidos() {
  const { token } = useMesa();
  const pedidos = usePedidos(token);
  const cancelar = useCancelarItem(token);
  const location = useLocation();
  const acabouDeEnviar = (location.state as { pedidoEnviado?: boolean } | null)?.pedidoEnviado;

  return (
    <div className="min-h-dvh bg-white text-tinta">
      <CabecalhoMesa voltar=".." />
      <main className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-5">
        <h1 className="text-2xl font-bold">Meus pedidos</h1>
        {acabouDeEnviar && (
          <p role="status" className="rounded-xl bg-mesa-50 px-4 py-3 text-mesa-800">
            Pedido enviado. Acompanhe aqui o preparo de cada item.
          </p>
        )}

        {cancelar.error && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {mensagemDeErro(cancelar.error)}
          </p>
        )}

        {pedidos.isPending ? (
          <Carregando />
        ) : pedidos.error ? (
          <p role="alert">{mensagemDeErro(pedidos.error)}</p>
        ) : pedidos.data.length === 0 ? (
          <div className="flex flex-col gap-3">
            <p className="text-tinta-suave">Você ainda não fez pedidos nesta mesa.</p>
            <Link to=".." relative="path" className="font-semibold text-mesa-700">
              Ver o cardápio
            </Link>
          </div>
        ) : (
          [...pedidos.data].reverse().map((pedido) => (
            <section key={pedido.id} aria-label={`Pedido das ${hora(pedido.criadoEm)}`}>
              <h2 className="mb-1 text-sm font-semibold text-tinta-suave">
                Pedido das {hora(pedido.criadoEm)}
              </h2>
              <ul className="divide-y divide-stone-100">
                {pedido.itens.map((item) => {
                  const resumo = resumoPersonalizacao(item);
                  return (
                    <li key={item.id} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="font-medium">
                          {item.quantidade}× {item.nomeProduto}
                        </p>
                        {resumo && <p className="text-sm text-tinta-suave">{resumo}</p>}
                        {podeTransicionarItem(item.status, StatusItem.CANCELADO) && (
                          <CancelarItem
                            item={item}
                            ocupado={cancelar.isPending}
                            aoConfirmar={() => cancelar.mutate(item.id)}
                          />
                        )}
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium ${COR_STATUS[item.status]}`}
                      >
                        {ROTULO_STATUS_ITEM[item.status]}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </main>
    </div>
  );
}

/** RN05: só enquanto Recebido. Pede confirmação antes de cancelar. */
function CancelarItem({
  item,
  ocupado,
  aoConfirmar,
}: {
  item: ItemPedidoDTO;
  ocupado: boolean;
  aoConfirmar(): void;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const botao = 'mt-1 rounded-lg py-1 text-sm font-medium disabled:opacity-50';

  if (!confirmando) {
    return (
      <button
        type="button"
        className={`${botao} text-red-700`}
        onClick={() => setConfirmando(true)}
      >
        Cancelar item
      </button>
    );
  }
  return (
    <div
      className="mt-1 flex flex-wrap items-center gap-3"
      role="group"
      aria-label={`Cancelar ${item.nomeProduto}?`}
    >
      <span className="text-sm">Cancelar {item.nomeProduto}?</span>
      <button
        type="button"
        disabled={ocupado}
        className={`${botao} text-red-700`}
        onClick={() => {
          setConfirmando(false);
          aoConfirmar();
        }}
      >
        Sim, cancelar
      </button>
      <button
        type="button"
        className={`${botao} text-tinta-suave`}
        onClick={() => setConfirmando(false)}
      >
        Manter
      </button>
    </div>
  );
}
