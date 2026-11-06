import { StatusMesa } from '@mesaon/shared';
import type { Mesa, MesaRepository } from '../modules/mesas/mesas.repository';

export function novaMesa(dados: Partial<Mesa> = {}): Mesa {
  const numero = dados.numero ?? 1;
  return {
    id: `mesa-${numero}`,
    numero,
    capacidade: 4,
    token: crypto.randomUUID(),
    status: StatusMesa.LIVRE,
    ativa: true,
    ...dados,
  };
}

export function criarMesaRepositoryEmMemoria(iniciais: Mesa[] = []) {
  const mesas = new Map(iniciais.map((m) => [m.id, { ...m }]));
  const encontrar = (filtro: (m: Mesa) => boolean) => [...mesas.values()].find(filtro) ?? null;

  const repositorio: MesaRepository = {
    listar: async () => [...mesas.values()].sort((a, b) => a.numero - b.numero),
    buscarPorId: async (id) => mesas.get(id) ?? null,
    buscarPorNumero: async (numero) => encontrar((m) => m.numero === numero),
    buscarPorToken: async (token) => encontrar((m) => m.token === token),
    async criar(dados) {
      const mesa = novaMesa({ ...dados, id: crypto.randomUUID() });
      mesas.set(mesa.id, mesa);
      return mesa;
    },
    async atualizar(id, dados) {
      const atual = mesas.get(id);
      if (!atual) throw new Error(`Mesa ${id} não existe`);
      const atualizada = { ...atual, ...dados };
      mesas.set(id, atualizada);
      return atualizada;
    },
    async atualizarStatus(id, de, para) {
      const mesa = mesas.get(id);
      if (mesa?.status !== de) return null;
      mesa.status = para;
      return { ...mesa };
    },
  };

  return { repositorio, mesas };
}
