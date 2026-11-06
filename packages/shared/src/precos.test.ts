import { describe, expect, it } from 'vitest';
import { calcularConta, calcularPrecoUnitario, calcularTaxaServico } from './precos';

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

describe('calcularTaxaServico (RN11)', () => {
  it('aplica o percentual e arredonda ao centavo', () => {
    expect(calcularTaxaServico(10000, 10)).toBe(1000);
    expect(calcularTaxaServico(1995, 10)).toBe(200); // 199,5 → 200
    expect(calcularTaxaServico(1994, 10)).toBe(199);
    expect(calcularTaxaServico(5000, 0)).toBe(0);
  });
});

describe('calcularConta (UC07)', () => {
  it('soma quantidade × preço, ignora cancelados e soma a taxa', () => {
    const conta = calcularConta(
      [
        { quantidade: 2, precoUnitCentavos: 1500, status: 'ENTREGUE' },
        { quantidade: 1, precoUnitCentavos: 4290, status: 'EM_PREPARO' },
        { quantidade: 3, precoUnitCentavos: 900, status: 'CANCELADO' },
      ],
      10,
    );
    expect(conta).toEqual({
      subtotalCentavos: 7290,
      taxaServicoCentavos: 729,
      totalCentavos: 8019,
    });
  });

  it('conta vazia é zero', () => {
    expect(calcularConta([], 10)).toEqual({
      subtotalCentavos: 0,
      taxaServicoCentavos: 0,
      totalCentavos: 0,
    });
  });
});
