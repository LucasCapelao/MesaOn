import type { MesaResumoDTO, StatusMesa } from '@mesaon/shared';
import { ROTULO_SETOR, ROTULO_STATUS_MESA, ROTULO_TIPO_CHAMADO, TipoChamado } from '@mesaon/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { Alerta } from '../../components/Alerta';
import { Carregando } from '../../components/Carregando';
import { prepararAudio, tocarAlerta, vibrar } from '../../lib/alertas';
import { mensagemDeErro } from '../../lib/erros';
import { minutosDesde, useAgora } from '../preparo/useAgora';
import { useEvento } from '../tempoReal/contexto';
import {
  CHAVE_MAPA_MESAS,
  CHAVE_PAINEL_GARCOM,
  useAtenderChamado,
  useEntregarItem,
  useLiberarMesa,
  useMapaMesas,
  usePainelGarcom,
} from './consultas';

type Aba = 'chamados' | 'prontos' | 'mesas';

const COR_MESA: Record<StatusMesa, string> = {
  LIVRE: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  RESERVADA: 'bg-sky-50 text-sky-800 ring-sky-200',
  OCUPADA: 'bg-stone-100 text-stone-800 ring-stone-200',
  AGUARDANDO_ATENDIMENTO: 'bg-amber-100 text-amber-900 ring-amber-300',
  AGUARDANDO_LIMPEZA: 'bg-red-50 text-red-800 ring-red-200',
};

const espera = (minutos: number) => (minutos < 1 ? 'agora' : `há ${minutos} min`);

// UC10 — Receber notificações, UC11 — Atender chamado, UC12 — Confirmar entrega (RF16–RF19),
// UC14 — Liberar mesa (RF21); o encerramento da conta (UC13) fica em PaginaEncerrarConta
export function PaginaGarcom() {
  const queryClient = useQueryClient();
  const painel = usePainelGarcom();
  const atender = useAtenderChamado();
  const entregar = useEntregarItem();
  const [aba, setAba] = useState<Aba>('chamados');
  const [alertasAtivos, setAlertasAtivos] = useState(false);
  const agora = useAgora(30_000);

  const invalidarPainel = () =>
    void queryClient.invalidateQueries({ queryKey: CHAVE_PAINEL_GARCOM });
  const notificar = () => {
    invalidarPainel();
    if (alertasAtivos) {
      tocarAlerta();
      vibrar();
    }
  };

  // RF16: som e vibração para item pronto, chamado e pedido de conta.
  useEvento('chamado:novo', notificar);
  useEvento('notificacao:item-pronto', notificar);
  useEvento('chamado:atendido', invalidarPainel);
  useEvento('item:status', invalidarPainel);
  useEvento('mesa:status', () => {
    invalidarPainel();
    void queryClient.invalidateQueries({ queryKey: CHAVE_MAPA_MESAS });
  });

  async function ativarAlertas() {
    await prepararAudio();
    tocarAlerta();
    vibrar();
    setAlertasAtivos(true);
  }

  const erroAcao = atender.error ?? entregar.error;
  const totais = {
    chamados: painel.data?.chamados.length ?? 0,
    prontos: painel.data?.itensProntos.length ?? 0,
    mesas: painel.data?.mesasAguardandoLimpeza.length ?? 0,
  };
  const abas: { id: Aba; rotulo: string }[] = [
    { id: 'chamados', rotulo: 'Chamados' },
    { id: 'prontos', rotulo: 'Prontos' },
    { id: 'mesas', rotulo: 'Mesas' },
  ];

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-4">
      <h1 className="sr-only">Atendimento</h1>
      {!alertasAtivos && (
        <button
          type="button"
          onClick={() => void ativarAlertas()}
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-left text-sm font-medium text-amber-900"
        >
          Toque aqui para ativar som e vibração nas notificações.
        </button>
      )}

      <div
        role="tablist"
        aria-label="Seções"
        className="grid grid-cols-3 gap-1 rounded-xl bg-stone-200 p-1"
      >
        {abas.map(({ id, rotulo }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={aba === id}
            onClick={() => setAba(id)}
            className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold ${
              aba === id ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'
            }`}
          >
            {rotulo}
            {totais[id] > 0 && (
              <span className="rounded-full bg-amber-700 px-2 text-xs text-white">
                {totais[id]}
              </span>
            )}
          </button>
        ))}
      </div>

      <Link
        to="/garcom/encerrar"
        className="rounded-xl border border-stone-300 bg-white px-4 py-3 text-center font-semibold text-stone-800"
      >
        Encerrar conta lendo o QR Code
      </Link>

      {erroAcao && <Alerta>{mensagemDeErro(erroAcao)}</Alerta>}

      {painel.isPending ? (
        <Carregando />
      ) : painel.error ? (
        <Alerta>{mensagemDeErro(painel.error)}</Alerta>
      ) : aba === 'chamados' ? (
        <section aria-label="Chamados" className="flex flex-col gap-2">
          {painel.data.chamados.length === 0 && (
            <p className="text-stone-600">Nenhum chamado aberto.</p>
          )}
          {painel.data.chamados.map((chamado) => (
            <article
              key={chamado.id}
              aria-label={`Mesa ${chamado.mesaNumero}: ${ROTULO_TIPO_CHAMADO[chamado.tipo]}`}
              className={`flex items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ${
                chamado.tipo === TipoChamado.FECHAMENTO ? 'ring-amber-300' : 'ring-stone-200'
              }`}
            >
              <div>
                <p className="text-xl font-bold text-stone-900">Mesa {chamado.mesaNumero}</p>
                <p className="text-sm text-stone-600">
                  {ROTULO_TIPO_CHAMADO[chamado.tipo]},{' '}
                  {espera(minutosDesde(chamado.criadoEm, agora))}
                </p>
              </div>
              {chamado.tipo === TipoChamado.CHAMADO ? (
                <button
                  type="button"
                  disabled={atender.isPending}
                  onClick={() => atender.mutate(chamado.id)}
                  className="rounded-lg bg-amber-700 px-5 py-3 font-semibold text-white disabled:opacity-50"
                >
                  Atender
                </button>
              ) : (
                <Link
                  to={`/garcom/encerrar?comanda=${encodeURIComponent(chamado.comandaId)}&mesa=${chamado.mesaNumero}`}
                  aria-label={`Encerrar conta da mesa ${chamado.mesaNumero}`}
                  className="rounded-lg bg-amber-700 px-4 py-3 text-center font-semibold text-white"
                >
                  Encerrar conta
                </Link>
              )}
            </article>
          ))}
        </section>
      ) : aba === 'prontos' ? (
        <section aria-label="Itens prontos" className="flex flex-col gap-2">
          {painel.data.itensProntos.length === 0 && (
            <p className="text-stone-600">Nenhum item aguardando entrega.</p>
          )}
          {painel.data.itensProntos.map((item) => (
            <article
              key={item.id}
              aria-label={`Mesa ${item.mesaNumero}: ${item.quantidade}× ${item.nomeProduto}`}
              className="flex items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-stone-200"
            >
              <div className="min-w-0">
                <p className="text-xl font-bold text-stone-900">Mesa {item.mesaNumero}</p>
                <p className="font-medium text-stone-800">
                  {item.quantidade}× {item.nomeProduto}
                </p>
                <p className="text-sm text-stone-600">
                  {ROTULO_SETOR[item.setorPreparo]}, pronto{' '}
                  {espera(minutosDesde(item.atualizadoEm, agora))}
                </p>
              </div>
              <button
                type="button"
                disabled={entregar.isPending}
                onClick={() => entregar.mutate(item.id)}
                className="shrink-0 rounded-lg bg-amber-700 px-5 py-3 font-semibold text-white disabled:opacity-50"
              >
                Entregue
              </button>
            </article>
          ))}
        </section>
      ) : (
        <>
          <MesasParaLimpar mesas={painel.data.mesasAguardandoLimpeza} />
          <MapaMesas />
        </>
      )}
    </main>
  );
}

/** UC14 — Liberar mesa: depois da limpeza, a mesa volta a ficar disponível (RN10). */
function MesasParaLimpar({ mesas }: { mesas: MesaResumoDTO[] }) {
  const liberar = useLiberarMesa();
  if (mesas.length === 0) return null;

  return (
    <section aria-labelledby="titulo-limpeza" className="flex flex-col gap-2">
      <h2 id="titulo-limpeza" className="font-semibold text-stone-900">
        Aguardando limpeza
      </h2>
      {liberar.error && <Alerta>{mensagemDeErro(liberar.error)}</Alerta>}
      {mesas.map((mesa) => (
        <article
          key={mesa.id}
          aria-label={`Mesa ${mesa.numero} aguardando limpeza`}
          className="flex items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-red-200"
        >
          <p className="text-xl font-bold text-stone-900">Mesa {mesa.numero}</p>
          <button
            type="button"
            disabled={liberar.isPending}
            onClick={() => liberar.mutate(mesa.id)}
            className="rounded-lg bg-amber-700 px-5 py-3 font-semibold text-white disabled:opacity-50"
          >
            Mesa limpa
          </button>
        </article>
      ))}
    </section>
  );
}

function MapaMesas() {
  const mesas = useMapaMesas();
  if (mesas.isPending) return <Carregando />;
  if (mesas.error) return <Alerta>{mensagemDeErro(mesas.error)}</Alerta>;

  return (
    <section aria-label="Mesas">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {mesas.data.map((mesa) => (
          <li
            key={mesa.id}
            aria-label={`Mesa ${mesa.numero}: ${ROTULO_STATUS_MESA[mesa.status]}`}
            className={`flex flex-col gap-1 rounded-xl p-3 ring-1 ${COR_MESA[mesa.status]}`}
          >
            <span className="text-lg font-bold">Mesa {mesa.numero}</span>
            <span className="text-sm">{ROTULO_STATUS_MESA[mesa.status]}</span>
            <span className="text-xs opacity-75">{mesa.capacidade} lugares</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
