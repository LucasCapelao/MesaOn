/**
 * Extrai o token da mesa do conteúdo do QR Code, que é a URL `${WEB_URL}/mesa/{token}` (RN01).
 * Aceita também o token puro. Devolve `null` se o texto não for de uma mesa do MesaOn.
 */
export function extrairTokenMesa(texto: string): string | null {
  const conteudo = texto.trim();
  const daUrl = /\/mesa\/([^/?#\s]+)\/?(?:[?#].*)?$/.exec(conteudo);
  if (daUrl) return decodeURIComponent(daUrl[1]!);
  return /^[\w-]{8,}$/.test(conteudo) ? conteudo : null;
}
