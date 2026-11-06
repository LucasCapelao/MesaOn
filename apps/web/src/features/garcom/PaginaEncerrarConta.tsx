import {
  FormaPagamento,
  ROTULO_FORMA_PAGAMENTO,
  ROTULO_STATUS_ITEM,
  ROTULO_TIPO_CHAMADO,
  StatusItem,
  TipoChamado,
  type ChamadoDTO,
  type ContaDTO,
  type ContaEncerradaDTO,
  type ItemContaDTO,
} from '@mesaon/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Alerta } from '../../components/Alerta';
import { Carregando } from '../../components/Carregando';
import { ErroApi } from '../../lib/api';
import { mensagemDeErro } from '../../lib/erros';
import { formatarCentavos } from '../../lib/moeda';
import { extrairTokenMesa } from '../../lib/qrCodeMesa';
import { useEvento } from '../tempoReal/contexto';
import {
  useCancelarItemGarcom,
  useContaGarcom,
  useEncerrarConta,
  useEntregarItem,
  usePainelGarcom,
  type IdentificacaoConta,
} from './consultas';
import { LeitorQrCode } from './LeitorQrCode';

const botaoPrimario =
  'rounded-lg bg-amber-700 px-5 py-3 font-semibold text-white disabled:opacity-50';
const botaoSecundario =
  'rounded-lg border border-stone-300 bg-white px-5 py-3 font-semibold text-stone-800 disabled:opacity-50';

// UC13 — Encerrar conta (RF20, RN09, RN10)
export function PaginaEncerrarConta() {
  const [parametros] = useSearchParams();
  // Vindo de um pedido de conta: a mesa esperada (UC13-E2) e a comanda, para o UC13-A1.
  const comandaDoChamado = parametros.get('comanda');
  const mesaEsperada = Number(parametros.get('mesa')) || null;

  const [identificacao, setIdentificacao] = useState<IdentificacaoConta | null>(null);
  const [resultado, setResultado] = useState<ContaEncerradaDTO | null>(null);

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-stone-900">Encerrar conta</h1>
        <Link to="/garcom" className="font-medium text-amber-800">
          Voltar ao painel
        </Link>
      </div>

      {resultado ? (
        <ContaEncerrada resultado={resultado} />
      ) : identificacao === null ? (
        <LerMesa
          mesaEsperada={mesaEsperada}
          comandaDoChamado={comandaDoChamado}
          aoIdentificar={setIdentificacao}
        />
      ) : (
        <ResumoConta
          identificacao={identificacao}
          mesaEsperada={'tokenMesa' in identificacao ? mesaEsperada : null}
          aoLerDeNovo={() => setIdentificacao(null)}
          aoEncerrar={setResultado}
        />
      )}
    </main>
  );
}

/** Passo 3: QR Code pela câmera ou, se não der, a mesa pela lista de chamados (UC13-A1). */
function LerMesa({
  mesaEsperada,
  comandaDoChamado,
  aoIdentificar,
}: {
  mesaEsperada: number | null;
  comandaDoChamado: string | null;
  aoIdentificar(id: IdentificacaoConta): void;
}) {
  const [erroLeitura, setErroLeitura] = useState<string | null>(null);
  const [erroCamera, setErroCamera] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);

  function aoLer(texto: string) {
    const tokenMesa = extrairTokenMesa(texto);
    if (tokenMesa) {
      aoIdentificar({ tokenMesa });
    } else {
      setErroLeitura('Este QR Code não é de uma mesa do MesaOn. Tente de novo.');
      setTentativa((t) => t + 1); // reabre o leitor para uma nova leitura
    }
  }

  return (
    <>
      <p className="text-stone-700">
        {mesaEsperada
          ? `Cobre a conta e leia o QR Code da mesa ${mesaEsperada}.`
          : 'Cobre a conta e leia o QR Code da mesa.'}
      </p>
      {erroCamera ? (
        <Alerta>{erroCamera}</Alerta>
      ) : (
        <LeitorQrCode key={tentativa} aoLer={aoLer} aoFalhar={setErroCamera} />
      )}
      {erroLeitura && <Alerta>{erroLeitura}</Alerta>}

      <section aria-labelledby="sem-qr" className="flex flex-col gap-2">
        <h2 id="sem-qr" className="font-semibold text-stone-900">
          Não conseguiu ler?
        </h2>
        {comandaDoChamado ? (
          <button
            type="button"
            className={botaoSecundario}
            onClick={() => aoIdentificar({ comandaId: comandaDoChamado })}
          >
            Usar a mesa {mesaEsperada} do chamado
          </button>
        ) : (
          <ListaDeChamados aoEscolher={(comandaId) => aoIdentificar({ comandaId })} />
        )}
      </section>
    </>
  );
}

function ListaDeChamados({ aoEscolher }: { aoEscolher(comandaId: string): void }) {
  const painel = usePainelGarcom();
  if (painel.isPending) return <Carregando />;
  if (painel.error) return <Alerta>{mensagemDeErro(painel.error)}</Alerta>;
  // Uma entrada por comanda; se a mesa pediu a conta, é esse o chamado mostrado.
  const porComanda = new Map<string, ChamadoDTO>();
  for (const chamado of painel.data.chamados) {
    if (!porComanda.has(chamado.comandaId) || chamado.tipo === TipoChamado.FECHAMENTO) {
      porComanda.set(chamado.comandaId, chamado);
    }
  }
  const chamados = [...porComanda.values()].sort((a, b) => a.mesaNumero - b.mesaNumero);
  if (chamados.length === 0) {
    return <p className="text-sm text-stone-600">Nenhuma mesa chamou. Leia o QR Code da mesa.</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {chamados.map((chamado) => (
        <li key={chamado.comandaId}>
          <button
            type="button"
            className={`${botaoSecundario} w-full text-left`}
            onClick={() => aoEscolher(chamado.comandaId)}
          >
            Mesa {chamado.mesaNumero}
            <span className="ml-2 text-sm font-normal text-stone-600">
              {ROTULO_TIPO_CHAMADO[chamado.tipo]}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Passos 4–7: resumo, itens pendentes (E1), mesa diferente (E2), forma de pagamento. */
function ResumoConta({
  identificacao,
  mesaEsperada,
  aoLerDeNovo,
  aoEncerrar,
}: {
  identificacao: IdentificacaoConta;
  mesaEsperada: number | null;
  aoLerDeNovo(): void;
  aoEncerrar(resultado: ContaEncerradaDTO): void;
}) {
  const queryClient = useQueryClient();
  const conta = useContaGarcom(identificacao);
  const encerrar = useEncerrarConta();
  const [forma, setForma] = useState<FormaPagamento | null>(null);
  const [outraMesaConfirmada, setOutraMesaConfirmada] = useState(false);

  // Outro garçom ou o preparo mudou um item: atualiza as pendências.
  useEvento('item:status', () => {
    void queryClient.invalidateQueries({ queryKey: ['garcom', 'conta'] });
  });

  if (conta.isPending) return <Carregando texto="Buscando a conta…" />;
  if (conta.error) {
    return (
      <>
        <Alerta>{mensagemDeErro(conta.error)}</Alerta>
        <button type="button" className={botaoSecundario} onClick={aoLerDeNovo}>
          Ler outro QR Code
        </button>
      </>
    );
  }

  const dados = conta.data;
  if (mesaEsperada && dados.mesaNumero !== mesaEsperada && !outraMesaConfirmada) {
    return (
      <div role="alertdialog" aria-labelledby="outra-mesa" className="flex flex-col gap-3">
        <p
          id="outra-mesa"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900"
        >
          Você leu o QR Code da mesa {dados.mesaNumero}, mas o pedido de conta é da mesa{' '}
          {mesaEsperada}.
        </p>
        <button
          type="button"
          className={botaoPrimario}
          onClick={() => setOutraMesaConfirmada(true)}
        >
          Continuar com a mesa {dados.mesaNumero}
        </button>
        <button type="button" className={botaoSecundario} onClick={aoLerDeNovo}>
          Ler de novo
        </button>
      </div>
    );
  }

  const pendentes = dados.itens.filter(
    (i) => i.status !== StatusItem.ENTREGUE && i.status !== StatusItem.CANCELADO,
  );
  const erroEncerrar =
    encerrar.error instanceof ErroApi && encerrar.error.codigo === 'ITENS_PENDENTES'
      ? null // a lista abaixo já mostra o que falta
      : encerrar.error;

  return (
    <>
      <section
        aria-label={`Conta da mesa ${dados.mesaNumero}`}
        className="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-stone-200"
      >
        <p className="text-xl font-bold text-stone-900">Mesa {dados.mesaNumero}</p>
        <Valores conta={dados} />
      </section>

      {pendentes.length > 0 && <ItensPendentes itens={pendentes} />}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold text-stone-900">Forma de pagamento recebida</legend>
        <div className="grid grid-cols-2 gap-2">
          {Object.values(FormaPagamento).map((opcao) => (
            <label
              key={opcao}
              className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-3 font-medium ${
                forma === opcao
                  ? 'border-amber-700 bg-amber-50 text-amber-900'
                  : 'border-stone-300 bg-white text-stone-800'
              }`}
            >
              <input
                type="radio"
                name="forma-pagamento"
                value={opcao}
                checked={forma === opcao}
                onChange={() => setForma(opcao)}
                className="accent-amber-700"
              />
              {ROTULO_FORMA_PAGAMENTO[opcao]}
            </label>
          ))}
        </div>
      </fieldset>

      {erroEncerrar && <Alerta>{mensagemDeErro(erroEncerrar)}</Alerta>}
      <button
        type="button"
        className={botaoPrimario}
        disabled={!forma || pendentes.length > 0 || encerrar.isPending}
        onClick={() =>
          forma &&
          encerrar.mutate(
            { ...identificacao, formaPagamento: forma },
            {
              onSuccess: aoEncerrar,
              onError: () => void conta.refetch(),
            },
          )
        }
      >
        {encerrar.isPending
          ? 'Encerrando…'
          : `Encerrar conta de ${formatarCentavos(dados.totalCentavos)}`}
      </button>
      <button type="button" className="py-2 font-medium text-amber-800" onClick={aoLerDeNovo}>
        Ler outro QR Code
      </button>
    </>
  );
}

function Valores({ conta }: { conta: ContaDTO }) {
  return (
    <>
      <ul className="flex flex-col gap-1 text-stone-800">
        {conta.itens.map((item) => (
          <li key={item.id} className="flex justify-between gap-3">
            <span>
              {item.quantidade}× {item.nomeProduto}
            </span>
            <span className="tabular-nums">{formatarCentavos(item.totalCentavos)}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-1 border-t border-stone-200 pt-3 text-stone-700">
        <p className="flex justify-between">
          <span>Subtotal</span>
          <span className="tabular-nums">{formatarCentavos(conta.subtotalCentavos)}</span>
        </p>
        <p className="flex justify-between">
          <span>Taxa de serviço ({conta.taxaServicoPercentual}%)</span>
          <span className="tabular-nums">{formatarCentavos(conta.taxaServicoCentavos)}</span>
        </p>
        <p className="flex justify-between text-lg font-bold text-stone-900">
          <span>Total</span>
          <span className="tabular-nums">{formatarCentavos(conta.totalCentavos)}</span>
        </p>
      </div>
    </>
  );
}

/** UC13-E1 — o que impede o encerramento (RN09) e como resolver cada item. */
function ItensPendentes({ itens }: { itens: ItemContaDTO[] }) {
  const entregar = useEntregarItem();
  const cancelar = useCancelarItemGarcom();
  const erro = entregar.error ?? cancelar.error;
  const ocupado = entregar.isPending || cancelar.isPending;

  return (
    <section
      aria-labelledby="titulo-pendentes"
      className="flex flex-col gap-2 rounded-xl border border-amber-300 bg-amber-50 p-4"
    >
      <h2 id="titulo-pendentes" className="font-semibold text-amber-900">
        {itens.length === 1 ? '1 item não entregue' : `${itens.length} itens não entregues`}
      </h2>
      <p className="text-sm text-amber-900">
        Para encerrar, todos os itens precisam estar entregues ou cancelados.
      </p>
      {erro && <Alerta>{mensagemDeErro(erro)}</Alerta>}
      <ul className="flex flex-col gap-2">
        {itens.map((item) => (
          <li
            key={item.id}
            aria-label={`${item.quantidade}× ${item.nomeProduto}: ${ROTULO_STATUS_ITEM[item.status]}`}
            className="flex items-center justify-between gap-3 rounded-lg bg-white p-3"
          >
            <span className="min-w-0">
              <span className="block font-medium text-stone-900">
                {item.quantidade}× {item.nomeProduto}
              </span>
              <span className="text-sm text-stone-600">{ROTULO_STATUS_ITEM[item.status]}</span>
            </span>
            {item.status === StatusItem.PRONTO ? (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => entregar.mutate(item.id)}
                className="shrink-0 rounded-lg bg-amber-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
              >
                Entregue
              </button>
            ) : item.status === StatusItem.RECEBIDO ? (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => cancelar.mutate(item.id)}
                className="shrink-0 rounded-lg border border-red-200 px-4 py-2 font-semibold text-red-700 disabled:opacity-50"
              >
                Cancelar item
              </button>
            ) : (
              <span className="shrink-0 text-sm text-stone-600">Aguarde o preparo</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Passo 8: confirmação; a mesa fica aguardando limpeza (UC14). */
function ContaEncerrada({ resultado }: { resultado: ContaEncerradaDTO }) {
  return (
    <section
      role="status"
      aria-label="Conta encerrada"
      className="flex flex-col gap-3 rounded-xl bg-white p-5 shadow-sm ring-1 ring-stone-200"
    >
      <p className="text-xl font-bold text-stone-900">
        Conta da mesa {resultado.mesaNumero} encerrada
      </p>
      <p className="text-stone-700">
        {formatarCentavos(resultado.totalCentavos)} recebidos (
        {ROTULO_FORMA_PAGAMENTO[resultado.formaPagamento]}).
      </p>
      <p className="text-stone-700">
        A mesa aguarda limpeza. Depois de limpar, toque em “Mesa limpa” na aba Mesas.
      </p>
      <Link to="/garcom" className={`${botaoPrimario} text-center`}>
        Voltar ao painel
      </Link>
    </section>
  );
}
