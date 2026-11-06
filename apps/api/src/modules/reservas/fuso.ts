// Datas no fuso do restaurante (FUSO_HORARIO). O servidor pode rodar em UTC (Docker).

/** Deslocamento do fuso em relação ao UTC, em minutos, no instante dado (ex.: −180). */
function deslocamentoMinutos(fuso: string, instante: Date): number {
  const nome =
    new Intl.DateTimeFormat('en-US', { timeZone: fuso, timeZoneName: 'longOffset' })
      .formatToParts(instante)
      .find((parte) => parte.type === 'timeZoneName')?.value ?? 'GMT';
  const partes = /GMT([+-])(\d{2}):(\d{2})/.exec(nome);
  if (!partes) return 0; // "GMT" puro = UTC
  const minutos = Number(partes[2]) * 60 + Number(partes[3]);
  return partes[1] === '-' ? -minutos : minutos;
}

/** Início e fim (exclusivo) do dia `AAAA-MM-DD` no fuso. */
export function limitesDoDia(data: string, fuso: string): { inicio: Date; fim: Date } {
  const meiaNoite = Date.parse(`${data}T00:00:00Z`);
  const proxima = meiaNoite + 24 * 60 * 60_000;
  return {
    inicio: new Date(meiaNoite - deslocamentoMinutos(fuso, new Date(meiaNoite)) * 60_000),
    fim: new Date(proxima - deslocamentoMinutos(fuso, new Date(proxima)) * 60_000),
  };
}

/** `AAAA-MM-DD` do instante no fuso. */
export function dataNoFuso(instante: Date, fuso: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: fuso,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instante);
}

/** `HH:MM` do instante no fuso, para mensagens. */
export function horaNoFuso(instante: Date, fuso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: fuso,
    hour: '2-digit',
    minute: '2-digit',
  }).format(instante);
}

/** O fuso existe no Intl do Node? (validação do .env) */
export function fusoValido(fuso: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: fuso });
    return true;
  } catch {
    return false;
  }
}
