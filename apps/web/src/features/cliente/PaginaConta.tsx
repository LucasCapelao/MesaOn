import { ROTULO_STATUS_ITEM, StatusComanda, StatusItem, type ContaDTO } from '@mesaon/shared';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Carregando } from '../../components/Carregando';
import { mensagemDeErro } from '../../lib/erros';
import { formatarCentavos } from '../../lib/moeda';
import { resumoPersonalizacao } from './carrinho/carrinho';
import { CabecalhoMesa } from './CabecalhoMesa';
import { useConta, useSolicitarFechamento } from './consultas';
import { useMesa } from './contextoMesa';
import { BotaoMesa } from './TelaAviso';

// UC07 — Consultar conta (RF10, RN11) e UC08 — Solicitar fechamento (RF11, RN04, RN08)
export function PaginaConta() {
  const { token } = useMesa();
  const conta = useConta(token);

  return (
    <div className="min-h-dvh bg-white text-tinta">
      <CabecalhoMesa voltar=".." />
      <main className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-5">
        <h1 className="text-2xl font-bold">Conta</h1>
        {conta.isPending ? (
          <Carregando texto="Carregando a conta…" />
        ) : conta.error ? (
          <div className="flex flex-col gap-3">
            <p role="alert">{mensagemDeErro(conta.error)}</p>
            <BotaoMesa onClick={() => conta.refetch()}>Tentar de novo</BotaoMesa>
          </div>
        ) : conta.data.itens.length === 0 ? (
          <div className="flex flex-col gap-3">
            <p className="text-tinta-suave">Você ainda não fez pedidos nesta mesa.</p>
            <Link to=".." relative="path" className="font-semibold text-mesa-700">
              Ver o cardápio
            </Link>
          </div>
        ) : (
          <>
            <Extrato conta={conta.data} />
            {conta.data.statusComanda === StatusComanda.ABERTA ? (
              <PedirConta token={token} itensPendentes={conta.data.itensPendentes} />
            ) : (
              <section
                role="status"
                aria-label="Conta pedida"
                className="flex flex-col gap-1 rounded-2xl bg-mesa-700 px-5 py-4 text-white"
              >
                <p className="text-lg font-bold">Garçom a caminho</p>
                <p>
                  Total a pagar:{' '}
                  <strong className="tabular-nums">
                    {formatarCentavos(conta.data.totalCentavos)}
                  </strong>
                </p>
                <p className="text-sm text-mesa-100">
                  O pagamento é feito com o garçom, aqui na mesa.
                </p>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

/** Os itens e os valores, no formato de uma comanda impressa. */
function Extrato({ conta }: { conta: ContaDTO }) {
  return (
    <section aria-label="Itens da conta" className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {conta.itens.map((item) => {
          const resumo = resumoPersonalizacao(item);
          return (
            <li key={item.id}>
              <Linha
                rotulo={
                  <span className="font-medium">
                    {item.quantidade}× {item.nomeProduto}
                  </span>
                }
                valor={formatarCentavos(item.totalCentavos)}
              />
              {(resumo || item.status !== StatusItem.ENTREGUE) && (
                <p className="text-sm text-tinta-suave">
                  {[resumo, item.status !== StatusItem.ENTREGUE && ROTULO_STATUS_ITEM[item.status]]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-2 border-t-2 border-dashed border-stone-300 pt-4">
        <Linha rotulo="Subtotal" valor={formatarCentavos(conta.subtotalCentavos)} />
        <Linha
          rotulo={`Taxa de serviço (${conta.taxaServicoPercentual}%)`}
          valor={formatarCentavos(conta.taxaServicoCentavos)}
        />
        <Linha rotulo="Total" valor={formatarCentavos(conta.totalCentavos)} destaque />
      </div>
    </section>
  );
}

function Linha({
  rotulo,
  valor,
  destaque = false,
}: {
  rotulo: ReactNode;
  valor: string;
  destaque?: boolean;
}) {
  return (
    <p className={`flex items-baseline gap-2 ${destaque ? 'text-lg font-bold' : ''}`}>
      <span>{rotulo}</span>
      <span aria-hidden className="mb-1 flex-1 border-b-2 border-dotted border-stone-300" />
      <span className={`tabular-nums ${destaque ? 'text-mesa-700' : 'font-semibold'}`}>
        {valor}
      </span>
    </p>
  );
}

/** UC08 passos 3–4, com o aviso de itens ainda não entregues (UC08-E1) e a desistência (A1). */
function PedirConta({ token, itensPendentes }: { token: string; itensPendentes: number }) {
  const solicitar = useSolicitarFechamento(token);
  const [confirmando, setConfirmando] = useState(false);

  const pedir = () => solicitar.mutate();

  return (
    <section aria-label="Pedir a conta" className="flex flex-col gap-3">
      {solicitar.error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {mensagemDeErro(solicitar.error)}
        </p>
      )}

      {confirmando ? (
        <div role="alertdialog" aria-labelledby="aviso-pendentes" className="flex flex-col gap-3">
          <p id="aviso-pendentes" className="rounded-xl bg-amber-50 px-4 py-3 text-amber-900">
            {itensPendentes === 1
              ? 'Ainda há 1 item a caminho.'
              : `Ainda há ${itensPendentes} itens a caminho.`}{' '}
            Se pedir a conta agora, o garçom traz o que falta antes de fechar.
          </p>
          <BotaoMesa onClick={pedir} disabled={solicitar.isPending}>
            Pedir a conta mesmo assim
          </BotaoMesa>
          <button
            type="button"
            onClick={() => setConfirmando(false)}
            className="py-2 font-semibold text-mesa-700"
          >
            Voltar
          </button>
        </div>
      ) : (
        <>
          <BotaoMesa
            onClick={() => (itensPendentes > 0 ? setConfirmando(true) : pedir())}
            disabled={solicitar.isPending}
          >
            {solicitar.isPending ? 'Pedindo a conta…' : 'Pedir a conta'}
          </BotaoMesa>
          <p className="text-center text-sm text-tinta-suave">
            Depois de pedir a conta, não é possível fazer novos pedidos.
          </p>
          <Link to=".." relative="path" className="py-2 text-center font-semibold text-mesa-700">
            Voltar ao cardápio
          </Link>
        </>
      )}
    </section>
  );
}
