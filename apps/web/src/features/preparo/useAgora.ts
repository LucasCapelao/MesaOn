import { useEffect, useState } from 'react';

/** Hora atual, atualizada a cada `intervaloMs` (para o tempo decorrido dos itens). */
export function useAgora(intervaloMs = 30_000) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), intervaloMs);
    return () => clearInterval(id);
  }, [intervaloMs]);
  return agora;
}

export function minutosDesde(iso: string, agora: number) {
  return Math.max(0, Math.floor((agora - Date.parse(iso)) / 60_000));
}
