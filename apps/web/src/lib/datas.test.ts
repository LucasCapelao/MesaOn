import { describe, expect, it } from 'vitest';
import { dataLocal, formatarTelefone, paraIso } from './datas';

describe('datas e telefone', () => {
  it('data local e ISO a partir de data e hora locais', () => {
    expect(dataLocal(new Date(2026, 10, 6, 23, 59))).toBe('2026-11-06');
    expect(paraIso('2026-11-06', '20:30')).toBe(new Date(2026, 10, 6, 20, 30).toISOString());
    expect(paraIso('2026-11-06', '')).toBeNull();
  });

  it('formata telefone fixo e celular', () => {
    expect(formatarTelefone('11987654321')).toBe('(11) 98765-4321');
    expect(formatarTelefone('1132104000')).toBe('(11) 3210-4000');
    expect(formatarTelefone('123')).toBe('123');
  });
});
