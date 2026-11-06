import { describe, expect, it } from 'vitest';
import { dataNoFuso, fusoValido, horaNoFuso, limitesDoDia } from './fuso';

const SP = 'America/Sao_Paulo';

describe('fuso do restaurante', () => {
  it('o dia em São Paulo vai das 03:00 UTC às 03:00 UTC do dia seguinte', () => {
    expect(limitesDoDia('2026-11-06', SP)).toEqual({
      inicio: new Date('2026-11-06T03:00:00Z'),
      fim: new Date('2026-11-07T03:00:00Z'),
    });
    expect(limitesDoDia('2026-11-06', 'UTC').inicio).toEqual(new Date('2026-11-06T00:00:00Z'));
  });

  it('22:30 de São Paulo ainda é o mesmo dia, embora já seja amanhã em UTC', () => {
    const instante = new Date('2026-11-07T01:30:00Z');
    expect(dataNoFuso(instante, SP)).toBe('2026-11-06');
    expect(horaNoFuso(instante, SP)).toBe('22:30');
  });

  it('valida o nome do fuso', () => {
    expect(fusoValido(SP)).toBe(true);
    expect(fusoValido('Lua/Base_Alfa')).toBe(false);
  });
});
