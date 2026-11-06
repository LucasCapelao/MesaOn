import { describe, expect, it } from 'vitest';
import { reservaSeguraMesa } from './regras';

const agora = new Date('2026-11-06T20:00:00Z');
const daqui = (minutos: number) => new Date(agora.getTime() + minutos * 60_000);

describe('reservaSeguraMesa (RN12)', () => {
  it.each([
    [31, false],
    [30, true],
    [0, true],
    [-15, true],
    [-16, false],
  ])('reserva daqui a %i min → %s', (minutos, esperado) => {
    expect(reservaSeguraMesa(daqui(minutos), agora)).toBe(esperado);
  });
});
