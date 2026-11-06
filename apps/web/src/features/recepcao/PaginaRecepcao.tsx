import {
  Perfil,
  ROTULO_STATUS_MESA,
  ROTULO_STATUS_RESERVA,
  StatusMesa,
  StatusReserva,
  type MesaResumoDTO,
  type ReservaDTO,
} from '@mesaon/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alerta } from '../../components/Alerta';
import { Botao } from '../../components/Botao';
import { BotaoConfirmar } from '../../components/BotaoConfirmar';
import { Carregando } from '../../components/Carregando';
import { dataLocal, diaPorExtenso, formatarTelefone, horaLocal } from '../../lib/datas';
import { mensagemDeErro } from '../../lib/erros';
import { useAuth } from '../auth/useAuth';
import { CHAVE_MAPA_MESAS, useMapaMesas } from '../salao/consultas';
import { COR_MESA } from '../salao/coresMesa';
import { useEvento } from '../tempoReal/contexto';
import { CHAVE_RESERVAS, useCancelarReserva, useReservasDoDia } from './consultas';
import { FormularioReserva } from './FormularioReserva';

const ROTULO_FILTRO: Record<StatusMesa, string> = {
  LIVRE: 'Livres',
  RESERVADA: 'Reservadas',
  OCUPADA: 'Ocupadas',
  AGUARDANDO_ATENDIMENTO: 'Aguardando atendimento',
  AGUARDANDO_LIMPEZA: 'Aguardando limpeza',
};

const CAPACIDADES = [2, 4, 6, 8];

// UC15 — Visualizar mapa de mesas (RF22, RF23) e UC16 — Reservar mesa (RF24, RF25, RN12)
export function PaginaRecepcao() {
  const { usuario } = useAuth();
  // A API só deixa a Recepção criar e cancelar; o admin consulta (docs/05).
  const podeReservar = usuario?.perfil === Perfil.RECEPCAO;
  const queryClient = useQueryClient();
  const hoje = dataLocal();
  const [dia, setDia] = useState(hoje);
  const [formulario, setFormulario] = useState<{ mesaId?: string } | null>(null);

  const todas = useMapaMesas();
  const reservasDeHoje = useReservasDoDia(hoje);

  // RF22: o mapa acompanha as mudanças do salão; reservas expiram ou se concluem junto.
  useEvento('mesa:status', () => {
    void queryClient.invalidateQueries({ queryKey: CHAVE_MAPA_MESAS });
    void queryClient.invalidateQueries({ queryKey: CHAVE_RESERVAS });
  });

  const proximaReserva = proximasPorMesa(reservasDeHoje.data ?? []);

  return (
    <main className="mx-auto grid max-w-7xl gap-6 p-4 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <MapaDaRecepcao
        todas={todas.data}
        proximaReserva={proximaReserva}
        aoEscolherMesa={podeReservar ? (mesaId) => setFormulario({ mesaId }) : undefined}
      />

      <section aria-labelledby="titulo-reservas" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="titulo-reservas" className="text-xl font-bold text-stone-900">
            Reservas
          </h2>
          {podeReservar && !formulario && (
            <Botao onClick={() => setFormulario({})}>Nova reserva</Botao>
          )}
        </div>

        {formulario && todas.data && (
          <FormularioReserva
            key={formulario.mesaId ?? 'nova'}
            mesas={todas.data}
            mesaInicial={formulario.mesaId}
            dataInicial={dia}
            aoCancelar={() => setFormulario(null)}
            aoCriar={(reserva) => {
              setFormulario(null);
              setDia(dataLocal(new Date(reserva.dataHora))); // mostra o dia da reserva criada
            }}
          />
        )}

        <ReservasDoDia dia={dia} hoje={hoje} aoTrocarDia={setDia} podeCancelar={podeReservar} />
      </section>
    </main>
  );
}

/** Próxima reserva ativa de hoje de cada mesa (ainda dentro da tolerância do RN12). */
function proximasPorMesa(reservas: ReservaDTO[]) {
  const limite = Date.now() - 15 * 60_000;
  const porMesa = new Map<string, ReservaDTO>();
  for (const reserva of reservas) {
    if (reserva.status !== StatusReserva.ATIVA) continue;
    if (new Date(reserva.dataHora).getTime() < limite) continue;
    if (!porMesa.has(reserva.mesaId)) porMesa.set(reserva.mesaId, reserva); // já vêm por horário
  }
  return porMesa;
}

function MapaDaRecepcao({
  todas,
  proximaReserva,
  aoEscolherMesa,
}: {
  todas: MesaResumoDTO[] | undefined;
  proximaReserva: Map<string, ReservaDTO>;
  aoEscolherMesa?: (mesaId: string) => void;
}) {
  const [status, setStatus] = useState<StatusMesa | undefined>();
  const [capacidadeMin, setCapacidadeMin] = useState<number | undefined>();
  const filtradas = useMapaMesas({ status, capacidadeMin });
  const contagem = (s?: StatusMesa) => todas?.filter((m) => !s || m.status === s).length ?? 0;

  return (
    <section aria-labelledby="titulo-mapa" className="flex flex-col gap-3">
      <h1 id="titulo-mapa" className="text-xl font-bold text-stone-900">
        Mapa de mesas
      </h1>

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Filtrar por status" className="flex flex-wrap gap-1.5">
          {[undefined, ...Object.values(StatusMesa)].map((s) => (
            <button
              key={s ?? 'todas'}
              type="button"
              aria-pressed={status === s}
              onClick={() => setStatus(s)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 ${
                status === s
                  ? 'bg-stone-900 text-white ring-stone-900'
                  : 'bg-white text-stone-700 ring-stone-300'
              }`}
            >
              {s ? ROTULO_FILTRO[s] : 'Todas'}{' '}
              <span className="tabular-nums opacity-70">{contagem(s)}</span>
            </button>
          ))}
        </div>
        <label className="ml-auto flex items-center gap-2 text-sm text-stone-700">
          Lugares
          <select
            value={capacidadeMin ?? ''}
            onChange={(e) => setCapacidadeMin(e.target.value ? Number(e.target.value) : undefined)}
            className="rounded-lg border border-stone-300 bg-white px-2 py-1.5"
          >
            <option value="">Qualquer</option>
            {CAPACIDADES.map((c) => (
              <option key={c} value={c}>
                {c} ou mais
              </option>
            ))}
          </select>
        </label>
      </div>

      {filtradas.isPending ? (
        <Carregando />
      ) : filtradas.error ? (
        <Alerta>{mensagemDeErro(filtradas.error)}</Alerta>
      ) : filtradas.data.length === 0 ? (
        <p className="rounded-xl bg-white p-6 text-center text-stone-600 ring-1 ring-stone-200">
          Nenhuma mesa com esses filtros.
        </p>
      ) : (
        <ul aria-label="Mesas" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {filtradas.data.map((mesa) => (
            <li key={mesa.id}>
              <CartaoMesa
                mesa={mesa}
                reserva={proximaReserva.get(mesa.id)}
                aoEscolher={aoEscolherMesa && (() => aoEscolherMesa(mesa.id))}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CartaoMesa({
  mesa,
  reserva,
  aoEscolher,
}: {
  mesa: MesaResumoDTO;
  reserva?: ReservaDTO;
  aoEscolher?: () => void;
}) {
  const descricao = `Mesa ${mesa.numero}: ${ROTULO_STATUS_MESA[mesa.status]}, ${mesa.capacidade} lugares${
    reserva ? `, reserva às ${horaLocal(reserva.dataHora)}` : ''
  }`;
  const conteudo = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className="text-2xl font-bold">{mesa.numero}</span>
        {/* Um ponto por lugar: a capacidade se lê de relance, como numa planta do salão. */}
        <span aria-hidden className="mt-2 flex max-w-16 flex-wrap justify-end gap-1">
          {Array.from({ length: mesa.capacidade }, (_, i) => (
            <span key={i} className="size-1.5 rounded-full bg-current opacity-60" />
          ))}
        </span>
      </span>
      <span className="text-sm font-medium">{ROTULO_STATUS_MESA[mesa.status]}</span>
      {reserva && (
        <span className="text-xs">
          Reserva às {horaLocal(reserva.dataHora)}, {reserva.nomeCliente.split(' ')[0]}
        </span>
      )}
    </>
  );
  const classe = `flex h-full w-full flex-col gap-1 rounded-xl p-3 text-left ring-1 ${COR_MESA[mesa.status]}`;

  return aoEscolher ? (
    <button
      type="button"
      aria-label={`${descricao}. Reservar esta mesa`}
      onClick={aoEscolher}
      className={`${classe} hover:ring-2 focus-visible:ring-2 focus-visible:outline-none`}
    >
      {conteudo}
    </button>
  ) : (
    <div aria-label={descricao} className={classe}>
      {conteudo}
    </div>
  );
}

function ReservasDoDia({
  dia,
  hoje,
  aoTrocarDia,
  podeCancelar,
}: {
  dia: string;
  hoje: string;
  aoTrocarDia(dia: string): void;
  podeCancelar: boolean;
}) {
  const reservas = useReservasDoDia(dia);
  const cancelar = useCancelarReserva();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <input
          type="date"
          aria-label="Dia das reservas"
          value={dia}
          onChange={(e) => e.target.value && aoTrocarDia(e.target.value)}
          className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm"
        />
        {dia !== hoje && (
          <button
            type="button"
            onClick={() => aoTrocarDia(hoje)}
            className="text-sm font-medium text-amber-800"
          >
            Hoje
          </button>
        )}
      </div>
      <p className="text-sm text-stone-600 first-letter:uppercase">{diaPorExtenso(dia)}</p>

      {cancelar.error && <Alerta>{mensagemDeErro(cancelar.error)}</Alerta>}
      {reservas.isPending ? (
        <Carregando />
      ) : reservas.error ? (
        <Alerta>{mensagemDeErro(reservas.error)}</Alerta>
      ) : reservas.data.length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-stone-600 ring-1 ring-stone-200">
          Nenhuma reserva neste dia.
        </p>
      ) : (
        <ul aria-label="Reservas do dia" className="flex flex-col gap-2">
          {reservas.data.map((reserva) => {
            const ativa = reserva.status === StatusReserva.ATIVA;
            return (
              <li
                key={reserva.id}
                aria-label={`${horaLocal(reserva.dataHora)}, ${reserva.nomeCliente}, mesa ${reserva.mesaNumero}`}
                className={`flex gap-3 rounded-xl bg-white p-3 ring-1 ring-stone-200 ${ativa ? '' : 'opacity-60'}`}
              >
                <span className="w-14 shrink-0 text-lg font-bold tabular-nums text-stone-900">
                  {horaLocal(reserva.dataHora)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold text-stone-900">
                    {reserva.nomeCliente}
                  </span>
                  <span className="text-sm text-stone-600">
                    Mesa {reserva.mesaNumero}, {reserva.pessoas}{' '}
                    {reserva.pessoas === 1 ? 'pessoa' : 'pessoas'}
                  </span>
                  <a
                    href={`tel:${reserva.telefone}`}
                    className="text-sm text-stone-600 underline-offset-2 hover:underline"
                  >
                    {formatarTelefone(reserva.telefone)}
                  </a>
                  {!ativa && (
                    <span className="text-sm font-medium text-stone-700">
                      {ROTULO_STATUS_RESERVA[reserva.status]}
                    </span>
                  )}
                </span>
                {ativa && podeCancelar && (
                  <div className="shrink-0 self-center">
                    <BotaoConfirmar
                      pergunta={`Cancelar a reserva de ${reserva.nomeCliente.split(' ')[0]}?`}
                      textoConfirmar="Sim, cancelar"
                      textoDesistir="Manter"
                      desabilitado={cancelar.isPending}
                      aoConfirmar={() => cancelar.mutate(reserva.id)}
                    >
                      Cancelar
                    </BotaoConfirmar>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
