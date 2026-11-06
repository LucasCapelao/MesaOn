import type { MesaDTO } from '@mesaon/shared';
import { useState } from 'react';
import { Alerta } from '../../../components/Alerta';
import { Botao } from '../../../components/Botao';
import { BotaoConfirmar } from '../../../components/BotaoConfirmar';
import { apiArquivo } from '../../../lib/api';
import { baixarArquivo, svgParaDataUrl } from '../../../lib/arquivos';
import { mensagemDeErro } from '../../../lib/erros';
import { useQrCodeSvg, useRegenerarQrCode } from './consultas';

/** QR Code da mesa com download e regeneração do token (RF29, RN01). */
export function PainelQrCode({ mesa, aoFechar }: { mesa: MesaDTO; aoFechar(): void }) {
  const { data: svg, error } = useQrCodeSvg(mesa);
  const regenerar = useRegenerarQrCode();
  const [erroDownload, setErroDownload] = useState<string>();

  async function baixar(formato: 'png' | 'svg') {
    setErroDownload(undefined);
    try {
      const arquivo = await apiArquivo(`/admin/mesas/${mesa.id}/qrcode?formato=${formato}`);
      baixarArquivo(arquivo, `mesa-${String(mesa.numero).padStart(2, '0')}.${formato}`);
    } catch (erro) {
      setErroDownload(mensagemDeErro(erro));
    }
  }

  const erro = error ?? regenerar.error;

  return (
    <section
      aria-label={`QR Code da mesa ${mesa.numero}`}
      className="flex flex-col gap-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-stone-200 sm:flex-row sm:p-6"
    >
      <div className="flex size-48 shrink-0 items-center justify-center self-center rounded-lg bg-stone-50">
        {svg ? (
          <img
            src={svgParaDataUrl(svg)}
            alt={`QR Code da mesa ${mesa.numero}`}
            className="size-full"
          />
        ) : (
          <span className="text-sm text-stone-500">{error ? 'Erro' : 'Gerando…'}</span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold text-stone-900">QR Code da mesa {mesa.numero}</h2>
          <Botao variante="secundario" onClick={aoFechar}>
            Fechar
          </Botao>
        </div>
        <p className="text-sm text-stone-600">
          Link de acesso: <span className="break-all font-mono text-xs">{mesa.urlAcesso}</span>
        </p>
        {erro && <Alerta>{mensagemDeErro(erro)}</Alerta>}
        {erroDownload && <Alerta>{erroDownload}</Alerta>}
        <div className="flex flex-wrap gap-2">
          <Botao variante="secundario" onClick={() => baixar('png')}>
            Baixar PNG
          </Botao>
          <Botao variante="secundario" onClick={() => baixar('svg')}>
            Baixar SVG
          </Botao>
          <BotaoConfirmar
            pergunta="O QR Code impresso deixará de funcionar. Gerar outro?"
            textoConfirmar="Gerar novo"
            desabilitado={regenerar.isPending}
            aoConfirmar={() => regenerar.mutate(mesa.id)}
          >
            Gerar novo QR Code
          </BotaoConfirmar>
        </div>
      </div>
    </section>
  );
}
