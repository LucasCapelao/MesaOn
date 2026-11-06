// Token JWT do funcionário, guardado no navegador. O acesso ao storage pode falhar
// (aba anônima, storage bloqueado), então tudo é protegido e o app funciona sem ele.
const CHAVE = 'mesaon:token';

let tokenEmMemoria: string | null = null;

export function lerToken(): string | null {
  try {
    return localStorage.getItem(CHAVE) ?? tokenEmMemoria;
  } catch {
    return tokenEmMemoria;
  }
}

export function salvarToken(token: string | null) {
  tokenEmMemoria = token;
  try {
    if (token) localStorage.setItem(CHAVE, token);
    else localStorage.removeItem(CHAVE);
  } catch {
    // segue só com o token em memória
  }
}
