// RN12 — janela em que uma reserva segura a mesa.

/** A mesa passa a Reservada este tempo antes do horário. */
export const ANTECEDENCIA_RESERVA_MINUTOS = 30;
/** Sem o cliente até este tempo depois do horário, a reserva expira. */
export const TOLERANCIA_RESERVA_MINUTOS = 15;

/** A reserva está na janela de 30 min antes até 15 min depois do horário (RN12). */
export function reservaSeguraMesa(dataHora: Date, agora: Date): boolean {
  const minutosAteReserva = (dataHora.getTime() - agora.getTime()) / 60_000;
  return (
    minutosAteReserva <= ANTECEDENCIA_RESERVA_MINUTOS &&
    minutosAteReserva >= -TOLERANCIA_RESERVA_MINUTOS
  );
}
