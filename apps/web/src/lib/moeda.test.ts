import { describe, expect, it } from 'vitest';
import { centavosParaCampo, formatarCentavos, lerCentavos } from './moeda';

describe('moeda', () => {
  it('formata centavos em reais', () => {
    expect(formatarCentavos(2490)).toBe('R$ 24,90');
    expect(formatarCentavos(123450)).toBe('R$ 1.234,50');
    expect(formatarCentavos(0)).toBe('R$ 0,00');
  });

  it.each([
    ['24,90', 2490],
    ['24,9', 2490],
    ['R$ 1.234,50', 123450],
    ['24.90', 2490],
    ['7', 700],
    ['0,05', 5],
  ])('lê "%s" como %i centavos', (texto, centavos) => {
    expect(lerCentavos(texto)).toBe(centavos);
  });

  it.each(['', 'abc', '1,234', '-5', '1.2.3'])('recusa "%s"', (texto) => {
    expect(lerCentavos(texto)).toBeNull();
  });

  it('converte centavos para o campo do formulário', () => {
    expect(centavosParaCampo(2490)).toBe('24,90');
    expect(centavosParaCampo(5)).toBe('0,05');
  });
});
