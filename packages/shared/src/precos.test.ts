import { describe, expect, it } from 'vitest';
import { calcularPrecoUnitario } from './precos';

describe('calcularPrecoUnitario', () => {
  it('soma os adicionais ao preço base', () => {
    expect(calcularPrecoUnitario(4290, [{ precoCentavos: 700 }, { precoCentavos: 400 }])).toBe(
      5390,
    );
  });

  it('sem adicionais, é o preço base', () => {
    expect(calcularPrecoUnitario(1690, [])).toBe(1690);
  });
});
