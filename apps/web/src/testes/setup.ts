import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { salvarToken } from '../lib/sessao';
import { criarSocketFalso, definirRespostaAck, socketsAbertos } from './socketFalso';

// Nada de conexões Socket.IO reais nos testes: o app recebe um socket falso controlável.
vi.mock('../lib/socket', () => ({ conectarSocket: (token?: string) => criarSocketFalso(token) }));

/**
 * O Node 25 expõe um `localStorage` global próprio que, sem `--localstorage-file`, não tem
 * os métodos da Web Storage API e encobre o do jsdom. Nos testes usamos um Storage em memória.
 */
class StorageEmMemoria implements Storage {
  private dados = new Map<string, string>();
  get length() {
    return this.dados.size;
  }
  clear() {
    this.dados.clear();
  }
  getItem(chave: string) {
    return this.dados.get(chave) ?? null;
  }
  key(indice: number) {
    return [...this.dados.keys()][indice] ?? null;
  }
  removeItem(chave: string) {
    this.dados.delete(chave);
  }
  setItem(chave: string, valor: string) {
    this.dados.set(chave, String(valor));
  }
}

const storage = new StorageEmMemoria();
const storageDaAba = new StorageEmMemoria();
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
Object.defineProperty(globalThis, 'sessionStorage', { value: storageDaAba, configurable: true });

afterEach(() => {
  cleanup();
  salvarToken(null);
  storage.clear();
  storageDaAba.clear();
  socketsAbertos.clear();
  definirRespostaAck();
  vi.unstubAllGlobals();
});
