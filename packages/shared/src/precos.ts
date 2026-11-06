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
