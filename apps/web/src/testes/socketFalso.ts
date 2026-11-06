import type { EventosServidor } from '@mesaon/shared';

type Ouvinte = (...args: unknown[]) => void;

/** Socket.IO de mentira: guarda ouvintes e o que o app emitiu; os testes disparam eventos do servidor. */
export class SocketFalso {
  ouvintes = new Map<string, Set<Ouvinte>>();
  emitidos: { evento: string; dados: unknown }[] = [];
  connected = false;

  constructor(readonly auth: Record<string, unknown>) {}

  connect() {
    socketsAbertos.add(this);
    queueMicrotask(() => this.conectar());
    return this;
  }

  on(evento: string, ouvinte: Ouvinte) {
    if (!this.ouvintes.has(evento)) this.ouvintes.set(evento, new Set());
    this.ouvintes.get(evento)!.add(ouvinte);
    return this;
  }

  off(evento: string, ouvinte: Ouvinte) {
    this.ouvintes.get(evento)?.delete(ouvinte);
    return this;
  }

  async emitWithAck(evento: string, dados: unknown) {
    this.emitidos.push({ evento, dados });
    return { ok: true };
  }

  disconnect() {
    this.connected = false;
    socketsAbertos.delete(this);
  }

  /** Simula conexão ou reconexão. */
  conectar() {
    this.connected = true;
    this.disparar('connect');
  }

  disparar(evento: string, ...args: unknown[]) {
    this.ouvintes.get(evento)?.forEach((ouvinte) => ouvinte(...args));
  }
}

export const socketsAbertos = new Set<SocketFalso>();

export function criarSocketFalso(token?: string) {
  return new SocketFalso(token ? { token } : {});
}

/** Envia um evento do servidor para todos os sockets abertos. */
export function eventoDoServidor<E extends keyof EventosServidor>(
  evento: E,
  payload: Parameters<EventosServidor[E]>[0],
) {
  socketsAbertos.forEach((s) => s.disparar(evento, payload));
}
