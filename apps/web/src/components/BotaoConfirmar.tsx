import { useState, type ReactNode } from 'react';
import { Botao } from './Botao';

interface Props {
  children: ReactNode;
  /** Texto da pergunta mostrada no segundo passo. */
  pergunta: string;
  textoConfirmar?: string;
  /** Rótulo do botão que desiste (ex.: "Manter" quando a ação já se chama "Cancelar"). */
  textoDesistir?: string;
  variante?: 'perigo' | 'secundario';
  desabilitado?: boolean;
  aoConfirmar(): void;
}

/** Ação destrutiva em dois cliques, sem diálogo modal do navegador. */
export function BotaoConfirmar({
  children,
  pergunta,
  textoConfirmar = 'Confirmar',
  textoDesistir = 'Cancelar',
  variante = 'perigo',
  desabilitado,
  aoConfirmar,
}: Props) {
  const [confirmando, setConfirmando] = useState(false);

  if (!confirmando) {
    return (
      <Botao variante={variante} disabled={desabilitado} onClick={() => setConfirmando(true)}>
        {children}
      </Botao>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2" role="group" aria-label={pergunta}>
      <span className="text-sm text-stone-700">{pergunta}</span>
      <Botao
        variante="perigo"
        disabled={desabilitado}
        onClick={() => {
          setConfirmando(false);
          aoConfirmar();
        }}
      >
        {textoConfirmar}
      </Botao>
      <Botao variante="secundario" onClick={() => setConfirmando(false)}>
        {textoDesistir}
      </Botao>
    </span>
  );
}
