// Regras de preço compartilhadas entre API (autoritativa) e web (exibição). Valores em centavos (RNF10).

/** Preço unitário do item = preço base + adicionais escolhidos (RF03). */
export function calcularPrecoUnitario(
  precoBaseCentavos: number,
  adicionais: readonly { precoCentavos: number }[],
): number {
  return adicionais.reduce(
    (total, adicional) => total + adicional.precoCentavos,
    precoBaseCentavos,
  );
}

/** RN11 — taxa de serviço sobre o subtotal, arredondada ao centavo. */
export function calcularTaxaServico(subtotalCentavos: number, percentual: number): number {
  return Math.round((subtotalCentavos * percentual) / 100);
}

/**
 * UC07 — valores da conta. Itens cancelados não entram (RN05); o preço é o congelado no
 * pedido (RNF10).
 */
export function calcularConta(
  itens: readonly { quantidade: number; precoUnitCentavos: number; status: string }[],
  percentualTaxa: number,
) {
  const subtotalCentavos = itens
    .filter((item) => item.status !== 'CANCELADO')
    .reduce((total, item) => total + item.quantidade * item.precoUnitCentavos, 0);
  const taxaServicoCentavos = calcularTaxaServico(subtotalCentavos, percentualTaxa);
  return {
    subtotalCentavos,
    taxaServicoCentavos,
    totalCentavos: subtotalCentavos + taxaServicoCentavos,
  };
}
