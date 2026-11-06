import { useQueries } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Alerta } from '../../../components/Alerta';
import { Botao } from '../../../components/Botao';
import { Carregando } from '../../../components/Carregando';
import { svgParaDataUrl } from '../../../lib/arquivos';
import { mensagemDeErro } from '../../../lib/erros';
import { qrCodeSvgQuery, useMesas } from './consultas';

// RF29 — impressão dos QR Codes das mesas ativas, um cartão por mesa.
export function PaginaImprimirQrCodes() {
  const { data: mesas, isPending, error } = useMesas();
  const ativas = (mesas ?? []).filter((m) => m.ativa);
  const qrCodes = useQueries({ queries: ativas.map(qrCodeSvgQuery) });

  if (isPending) return <Carregando />;
  if (error) return <Alerta>{mensagemDeErro(error)}</Alerta>;

  const carregando = qrCodes.some((q) => q.isPending);
  const erroQr = qrCodes.find((q) => q.error)?.error;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-sm text-stone-600">
          {ativas.length} QR Codes, um por mesa ativa. Recorte nas linhas pontilhadas.
        </p>
        <div className="flex gap-2">
          <Link
            to=".."
            relative="path"
            className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-800 hover:bg-stone-50"
          >
            Voltar
          </Link>
          <Botao disabled={carregando} onClick={() => window.print()}>
            Imprimir
          </Botao>
        </div>
      </div>
      {erroQr && <Alerta>{mensagemDeErro(erroQr)}</Alerta>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2 print:gap-0">
        {ativas.map((mesa, indice) => {
          const svg = qrCodes[indice]?.data;
          return (
            <article
              key={mesa.id}
              className="flex break-inside-avoid flex-col items-center gap-2 rounded-xl border-2 border-dashed border-stone-300 bg-white p-6 text-center print:rounded-none"
            >
              <p className="text-sm font-semibold uppercase tracking-widest text-amber-700">
                MesaOn
              </p>
              <p className="text-3xl font-bold text-stone-900">Mesa {mesa.numero}</p>
              {svg ? (
                <img
                  src={svgParaDataUrl(svg)}
                  alt={`QR Code da mesa ${mesa.numero}`}
                  className="size-48"
                />
              ) : (
                <div className="size-48 bg-stone-50" aria-hidden />
              )}
              <p className="text-sm text-stone-600">
                Aponte a câmera do celular para ver o cardápio e fazer seu pedido.
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
