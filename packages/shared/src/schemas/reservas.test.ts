import { describe, expect, it } from 'vitest';
import { criarReservaSchema, filtroReservasSchema } from './reservas';

const valida = {
  mesaId: 'm-1',
  nomeCliente: '  Ana Souza ',
  telefone: '(11) 98765-4321',
  dataHora: '2026-11-06T20:00:00-03:00',
  pessoas: 4,
};

describe('criarReservaSchema (RF24)', () => {
  it('normaliza nome e telefone', () => {
    expect(criarReservaSchema.parse(valida)).toMatchObject({
      nomeCliente: 'Ana Souza',
      telefone: '11987654321',
    });
  });

  it('recusa telefone sem DDD, data sem fuso e pessoas fora da faixa', () => {
    const r = criarReservaSchema.safeParse({
      ...valida,
      telefone: '98765-4321',
      dataHora: '2026-11-06T20:00',
      pessoas: 0,
    });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.path.join('.')).sort()).toEqual([
      'dataHora',
      'pessoas',
      'telefone',
    ]);
  });
});

describe('filtroReservasSchema', () => {
  it('aceita AAAA-MM-DD ou nada', () => {
    expect(filtroReservasSchema.parse({ data: '2026-11-06' })).toEqual({ data: '2026-11-06' });
    expect(filtroReservasSchema.parse({})).toEqual({});
    expect(filtroReservasSchema.safeParse({ data: '06/11/2026' }).success).toBe(false);
  });
});
