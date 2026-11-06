import { ROTULO_STATUS_MESA, type MesaDTO } from '@mesaon/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { Alerta } from '../../../components/Alerta';
import { Botao } from '../../../components/Botao';
import { BotaoConfirmar } from '../../../components/BotaoConfirmar';
import { Carregando } from '../../../components/Carregando';
import { mensagemDeErro } from '../../../lib/erros';
import { useAlterarAtiva, useMesas } from './consultas';
import { FormularioMesa } from './FormularioMesa';
import { PainelQrCode } from './PainelQrCode';

type Painel =
  { tipo: 'nova' } | { tipo: 'editar'; mesa: MesaDTO } | { tipo: 'qrcode'; id: string } | null;

// UC18 — Manter mesas e QR Codes (RF29, RN01)
export function PaginaMesas() {
  const { data: mesas, isPending, error } = useMesas();
  const alterarAtiva = useAlterarAtiva();
  const [painel, setPainel] = useState<Painel>(null);

  if (isPending) return <Carregando />;
  if (error) return <Alerta>{mensagemDeErro(error)}</Alerta>;

  const proximoNumero = Math.max(0, ...mesas.map((m) => m.numero)) + 1;
  // Busca a mesa atual na lista para refletir um token regenerado.
  const mesaDoQr = painel?.tipo === 'qrcode' ? mesas.find((m) => m.id === painel.id) : undefined;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-stone-600">
          {mesas.filter((m) => m.ativa).length} mesas ativas de {mesas.length}
        </p>
        <div className="flex gap-2">
          <Link
            to="imprimir"
            className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-800 hover:bg-stone-50"
          >
            Imprimir QR Codes
          </Link>
          {painel === null && <Botao onClick={() => setPainel({ tipo: 'nova' })}>Nova mesa</Botao>}
        </div>
      </div>

      {painel?.tipo === 'nova' && (
        <FormularioMesa proximoNumero={proximoNumero} aoConcluir={() => setPainel(null)} />
      )}
      {painel?.tipo === 'editar' && (
        <FormularioMesa
          key={painel.mesa.id}
          mesa={painel.mesa}
          proximoNumero={proximoNumero}
          aoConcluir={() => setPainel(null)}
        />
      )}
      {mesaDoQr && <PainelQrCode mesa={mesaDoQr} aoFechar={() => setPainel(null)} />}
      {alterarAtiva.error && <Alerta>{mensagemDeErro(alterarAtiva.error)}</Alerta>}

      <div className="overflow-x-auto rounded-xl bg-white shadow-sm ring-1 ring-stone-200">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-stone-200 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3 font-medium">Mesa</th>
              <th className="px-4 py-3 font-medium">Lugares</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Situação</th>
              <th className="px-4 py-3 font-medium">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {mesas.map((m) => (
              <tr key={m.id} className={m.ativa ? 'text-stone-800' : 'text-stone-400'}>
                <td className="px-4 py-3 font-semibold">{m.numero}</td>
                <td className="px-4 py-3">{m.capacidade}</td>
                <td className="px-4 py-3">{ROTULO_STATUS_MESA[m.status]}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      m.ativa ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-500'
                    }`}
                  >
                    {m.ativa ? 'Ativa' : 'Inativa'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap justify-end gap-2">
                    <Botao
                      variante="secundario"
                      onClick={() => setPainel({ tipo: 'qrcode', id: m.id })}
                    >
                      QR Code
                    </Botao>
                    <Botao
                      variante="secundario"
                      onClick={() => setPainel({ tipo: 'editar', mesa: m })}
                    >
                      Editar
                    </Botao>
                    {m.ativa ? (
                      <BotaoConfirmar
                        pergunta={`Desativar a mesa ${m.numero}?`}
                        textoConfirmar="Desativar"
                        desabilitado={alterarAtiva.isPending}
                        aoConfirmar={() => alterarAtiva.mutate({ id: m.id, ativa: false })}
                      >
                        Desativar
                      </BotaoConfirmar>
                    ) : (
                      <Botao
                        variante="secundario"
                        disabled={alterarAtiva.isPending}
                        onClick={() => alterarAtiva.mutate({ id: m.id, ativa: true })}
                      >
                        Reativar
                      </Botao>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
