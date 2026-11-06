import {
  Perfil,
  ROTULO_SETOR,
  ROTULO_STATUS_ITEM,
  STATUS_PREPARO,
  SetorPreparo,
} from '@mesaon/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alerta } from '../../components/Alerta';
import { Carregando } from '../../components/Carregando';
import { ErroApi } from '../../lib/api';
import { mensagemDeErro } from '../../lib/erros';
import { useAuth } from '../auth/useAuth';
import { useEvento } from '../tempoReal/contexto';
import { prepararAudio, tocarAlerta } from '../../lib/alertas';
import { CartaoItem } from './CartaoItem';
import { CHAVE_PREPARO, useAvancarStatus, useFilaPreparo } from './consultas';
import { useAgora } from './useAgora';

const SETOR_DO_PERFIL: Partial<Record<Perfil, SetorPreparo>> = {
  COZINHA: SetorPreparo.COZINHA,
  BAR: SetorPreparo.BAR,
};

const CHAVE_SOM = 'mesaon:preparo:som';
function lerPreferenciaSom() {
  try {
    return localStorage.getItem(CHAVE_SOM) === 'sim';
  } catch {
    return false;
  }
}

// UC09 — Gerenciar fila de preparo (RF12–RF15, RN06)
export function PaginaPreparo() {
  const { usuario } = useAuth();
  const queryClient = useQueryClient();
  const setorProprio = usuario ? SETOR_DO_PERFIL[usuario.perfil] : undefined;
  const [aba, setAba] = useState<SetorPreparo>(setorProprio ?? SetorPreparo.COZINHA);
  const [somAtivo, setSomAtivo] = useState(false);
  const [aviso, setAviso] = useState<string>();
  const agora = useAgora();

  // O ADMIN está nas salas dos dois setores; os preparadores, só na do próprio (docs/06).
  const recebeEventos = usuario?.perfil === Perfil.ADMIN || aba === setorProprio;
  const fila = useFilaPreparo(aba, recebeEventos);
  const avancar = useAvancarStatus();
  const podeAlterar = aba === setorProprio;

  useEvento('pedido:criado', () => {
    void queryClient.invalidateQueries({ queryKey: CHAVE_PREPARO });
    if (somAtivo) tocarAlerta(); // UC09, passo 3
  });
  useEvento('item:status', () => {
    void queryClient.invalidateQueries({ queryKey: CHAVE_PREPARO });
  });

  async function alternarSom() {
    if (!somAtivo) {
      await prepararAudio();
      tocarAlerta();
    }
    setSomAtivo(!somAtivo);
    try {
      localStorage.setItem(CHAVE_SOM, somAtivo ? 'nao' : 'sim');
    } catch {
      // preferência só nesta sessão
    }
  }

  function avancarItem(id: string, status: 'EM_PREPARO' | 'PRONTO') {
    setAviso(undefined);
    avancar.mutate(
      { id, status },
      {
        onError: (erro) =>
          // UC09-E1: cancelado ou alterado em outro terminal; a fila é recarregada (onSettled).
          setAviso(erro instanceof ErroApi ? erro.message : mensagemDeErro(erro)),
      },
    );
  }

  return (
    <main className="flex flex-col gap-4 p-4 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Setor" className="flex gap-1 rounded-xl bg-stone-200 p-1">
          {Object.values(SetorPreparo).map((setor) => (
            <button
              key={setor}
              type="button"
              role="tab"
              aria-selected={aba === setor}
              onClick={() => setAba(setor)}
              className={`rounded-lg px-5 py-2 text-base font-semibold ${
                aba === setor ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'
              }`}
            >
              {ROTULO_SETOR[setor]}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          {!podeAlterar && <span className="text-sm text-stone-600">Somente consulta</span>}
          <button
            type="button"
            aria-pressed={somAtivo}
            onClick={() => void alternarSom()}
            className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-800"
          >
            {somAtivo ? 'Som ativado' : lerPreferenciaSom() ? 'Reativar som' : 'Ativar som'}
          </button>
        </div>
      </div>

      <h1 className="sr-only">Painel de preparo</h1>
      {aviso && <Alerta>{aviso}</Alerta>}

      {fila.isPending ? (
        <Carregando />
      ) : fila.error ? (
        <Alerta>{mensagemDeErro(fila.error)}</Alerta>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {STATUS_PREPARO.map((status) => {
            const itens = fila.data.itens.filter((i) => i.status === status);
            return (
              <section
                key={status}
                aria-labelledby={`coluna-${status}`}
                className="flex flex-col gap-3 rounded-2xl bg-stone-200/60 p-3"
              >
                <h2
                  id={`coluna-${status}`}
                  className="flex items-center justify-between px-1 font-semibold text-stone-800"
                >
                  {ROTULO_STATUS_ITEM[status]}
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-sm">
                    {itens.length}
                  </span>
                </h2>
                {itens.length === 0 && <p className="px-1 text-sm text-stone-500">Nenhum item.</p>}
                {itens.map((item) => (
                  <CartaoItem
                    key={item.id}
                    item={item}
                    agora={agora}
                    limiteAtrasoMinutos={fila.data.limiteAtrasoMinutos}
                    podeAlterar={podeAlterar}
                    ocupado={avancar.isPending && avancar.variables.id === item.id}
                    aoAvancar={(proximo) => avancarItem(item.id, proximo)}
                  />
                ))}
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
