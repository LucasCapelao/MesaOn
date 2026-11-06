// Dinheiro trafega em centavos (RNF10); o formato R$ existe só na interface.

const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatarCentavos(centavos: number): string {
  // Intl usa espaço não separável entre "R$" e o valor; trocamos por espaço comum.
  return formatador.format(centavos / 100).replace(/\u00a0/g, ' ');
}

/** "24,90", "R$ 1.234,50" ou "24.90" → centavos. Devolve null se não for um valor válido. */
export function lerCentavos(texto: string): number | null {
  let limpo = texto.replace(/R\$|\s/g, '');
  if (limpo === '') return null;
  if (limpo.includes(',')) limpo = limpo.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(limpo)) return null;
  return Math.round(Number(limpo) * 100);
}

/** Centavos → texto para campo de formulário ("24,90"). */
export function centavosParaCampo(centavos: number): string {
  return (centavos / 100).toFixed(2).replace('.', ',');
}
