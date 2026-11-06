import { chaveCarrinhoSalvo } from './carrinho/carrinho';

// UC13 passo 8 — fim da sessão do cliente quando a conta é encerrada.
// A marca fica no sessionStorage (só desta aba): recarregar a página mostra "Conta encerrada"
// em vez de abrir uma comanda nova para quem já pagou.

const chave = (token: string) => `mesaon:conta-encerrada:${token}`;

export function contaFoiEncerrada(token: string): boolean {
  try {
    return sessionStorage.getItem(chave(token)) !== null;
  } catch {
    return false;
  }
}

/** Marca a sessão como encerrada e descarta o carrinho que sobrou. */
export function marcarContaEncerrada(token: string) {
  try {
    sessionStorage.setItem(chave(token), new Date().toISOString());
    localStorage.removeItem(chaveCarrinhoSalvo(token));
  } catch {
    // sem storage: a sessão termina só na memória
  }
}

/** O cliente quer começar um novo atendimento nesta mesa. */
export function esquecerContaEncerrada(token: string) {
  try {
    sessionStorage.removeItem(chave(token));
  } catch {
    // nada a esquecer
  }
}
