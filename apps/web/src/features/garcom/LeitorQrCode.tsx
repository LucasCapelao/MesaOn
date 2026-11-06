import { useEffect, useId, useRef } from 'react';

interface Props {
  /** Chamado uma vez, com o texto do primeiro QR Code lido. */
  aoLer(texto: string): void;
  aoFalhar(mensagem: string): void;
}

function mensagemDaCamera(erro: unknown) {
  if (!window.isSecureContext) {
    return 'A câmera só abre em conexão segura (HTTPS ou localhost). Selecione a mesa pela lista.';
  }
  const nome = erro instanceof Error ? erro.name : String(erro);
  if (/NotAllowed|Permission/i.test(nome)) {
    return 'Sem permissão para usar a câmera. Libere o acesso no navegador ou selecione a mesa pela lista.';
  }
  return 'Não foi possível abrir a câmera. Selecione a mesa pela lista.';
}

/**
 * UC13 passo 3 — lê o QR Code da mesa com a câmera traseira (html5-qrcode). A biblioteca é
 * carregada só quando o leitor aparece, para não pesar nas outras telas.
 */
export function LeitorQrCode({ aoLer, aoFalhar }: Props) {
  const id = `leitor-${useId().replace(/[^\w-]/g, '')}`;
  const callbacks = useRef({ aoLer, aoFalhar });
  useEffect(() => {
    callbacks.current = { aoLer, aoFalhar };
  });

  useEffect(() => {
    let cancelado = false;
    let lido = false;
    let iniciando: Promise<unknown> = Promise.resolve();
    let parar = async () => {};

    void (async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (cancelado) return;
        const leitor = new Html5Qrcode(id, { verbose: false });
        parar = async () => {
          if (leitor.isScanning) await leitor.stop();
          leitor.clear();
        };
        iniciando = leitor.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (texto) => {
            if (lido) return;
            lido = true;
            callbacks.current.aoLer(texto);
          },
          () => {}, // quadro sem QR Code: continua tentando
        );
        await iniciando;
      } catch (erro) {
        if (!cancelado) callbacks.current.aoFalhar(mensagemDaCamera(erro));
      }
    })();

    return () => {
      cancelado = true;
      // Só dá para parar depois que a câmera terminou de abrir.
      void iniciando.then(() => parar()).catch(() => {});
    };
  }, [id]);

  return (
    <div
      id={id}
      aria-label="Câmera para ler o QR Code"
      className="aspect-square w-full overflow-hidden rounded-xl bg-stone-900"
    />
  );
}
