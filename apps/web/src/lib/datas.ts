// Datas no fuso do dispositivo (o tablet da recepção fica no restaurante).

/** `AAAA-MM-DD` do dia local. */
export function dataLocal(instante: Date = new Date()): string {
  const a = instante.getFullYear();
  const m = String(instante.getMonth() + 1).padStart(2, '0');
  const d = String(instante.getDate()).padStart(2, '0');
  return `${a}-${m}-${d}`;
}

/** `HH:MM` local de um ISO. */
export function horaLocal(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/** ISO de uma data (`AAAA-MM-DD`) e hora (`HH:MM`) locais; `null` se faltar algo. */
export function paraIso(data: string, hora: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{2}:\d{2}$/.test(hora)) return null;
  const instante = new Date(`${data}T${hora}:00`);
  return Number.isNaN(instante.getTime()) ? null : instante.toISOString();
}

/** "sexta-feira, 6 de novembro" */
export function diaPorExtenso(data: string): string {
  return new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

/** 11987654321 → (11) 98765-4321 */
export function formatarTelefone(digitos: string): string {
  const m = /^(\d{2})(\d{4,5})(\d{4})$/.exec(digitos);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : digitos;
}
