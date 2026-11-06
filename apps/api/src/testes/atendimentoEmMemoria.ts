import {
  STATUS_PREPARO,
  StatusComanda,
  StatusItem,
  StatusMesa,
  StatusReserva,
} from '@mesaon/shared';
import type {
  ItemProntoEvento,
  ItemStatusEvento,
  MesaStatusEvento,
  PedidoCriadoEvento,
  SetorPreparo,
} from '@mesaon/shared';
import type { Notificador } from '../realtime/notificador';
import type { Comanda, ComandaRepository } from '../modules/contas/comandas.repository';
import type { Mesa } from '../modules/mesas/mesas.repository';
import type {
  ItemComContexto,
  Pedido,
  PedidoRepository,
} from '../modules/pedidos/pedidos.repository';
import type { ReservaRepository } from '../modules/reservas/reservas.repository';

export interface ReservaEmMemoria {
  id: string;
  mesaId: string;
  nomeCliente: string;
  dataHora: Date;
  status: StatusReserva;
}

export interface EstadoAtendimento {
  comandas?: Comanda[];
  reservas?: ReservaEmMemoria[];
  pedidos?: (Pedido & { comandaId: string })[];
}

/** Comandas, reservas e pedidos em memória, ligados ao mapa de mesas (abrir comanda ocupa a mesa). */
export function criarAtendimentoEmMemoria(
  mesas: Map<string, Mesa>,
  inicial: EstadoAtendimento = {},
) {
  const comandas = new Map((inicial.comandas ?? []).map((c) => [c.id, { ...c }]));
  const reservas = new Map((inicial.reservas ?? []).map((r) => [r.id, { ...r }]));
  const pedidos = new Map((inicial.pedidos ?? []).map((p) => [p.id, structuredClone(p)]));
  let relogio = Date.parse('2026-11-06T19:00:00Z');
  const agora = () => new Date((relogio += 1000));

  const naoEncerrada = (mesaId: string) =>
    [...comandas.values()].find(
      (c) => c.mesaId === mesaId && c.status !== StatusComanda.ENCERRADA,
    ) ?? null;

  const comandaRepository: ComandaRepository = {
    buscarNaoEncerradaDaMesa: async (mesaId) => naoEncerrada(mesaId),
    async abrir({ mesaId, reservaId }) {
      if (naoEncerrada(mesaId)) return null; // índice parcial
      const comanda: Comanda = {
        id: crypto.randomUUID(),
        mesaId,
        status: StatusComanda.ABERTA,
        abertaEm: agora(),
      };
      comandas.set(comanda.id, comanda);
      mesas.get(mesaId)!.status = StatusMesa.OCUPADA;
      if (reservaId) reservas.get(reservaId)!.status = StatusReserva.CONCLUIDA;
      return comanda;
    },
  };

  const reservaRepository: ReservaRepository = {
    buscarAtivaDaMesa: async (mesaId) =>
      [...reservas.values()]
        .filter((r) => r.mesaId === mesaId && r.status === StatusReserva.ATIVA)
        .sort((a, b) => a.dataHora.getTime() - b.dataHora.getTime())[0] ?? null,
  };

  function comContexto(pedido: Pedido & { comandaId: string }, itemId: string): ItemComContexto {
    const item = pedido.itens.find((i) => i.id === itemId)!;
    const comanda = comandas.get(pedido.comandaId)!;
    const mesa = mesas.get(comanda.mesaId)!;
    return structuredClone({
      ...item,
      pedidoId: pedido.id,
      pedidoCriadoEm: pedido.criadoEm,
      comandaId: comanda.id,
      comandaStatus: comanda.status,
      mesaId: mesa.id,
      mesaNumero: mesa.numero,
    });
  }

  const pedidoDoItem = (itemId: string) =>
    [...pedidos.values()].find((p) => p.itens.some((i) => i.id === itemId));

  const pedidoRepository: PedidoRepository = {
    async registrar(comandaId, itens) {
      if (comandas.get(comandaId)?.status !== StatusComanda.ABERTA) return null;
      const criadoEm = agora();
      const pedido = {
        id: crypto.randomUUID(),
        comandaId,
        criadoEm,
        itens: itens.map((item) => ({
          ...item,
          id: crypto.randomUUID(),
          status: StatusItem.RECEBIDO,
          atualizadoEm: criadoEm,
        })),
      };
      pedidos.set(pedido.id, pedido);
      return structuredClone(pedido);
    },
    listarDaComanda: async (comandaId) =>
      [...pedidos.values()]
        .filter((p) => p.comandaId === comandaId)
        .sort((a, b) => a.criadoEm.getTime() - b.criadoEm.getTime()),

    listarParaPreparo: async (setor) =>
      [...pedidos.values()]
        .sort((a, b) => a.criadoEm.getTime() - b.criadoEm.getTime())
        .flatMap((p) =>
          p.itens
            .filter(
              (i) =>
                i.setorPreparo === setor &&
                (STATUS_PREPARO as readonly StatusItem[]).includes(i.status),
            )
            .map((i) => comContexto(p, i.id)),
        ),

    async buscarItem(id) {
      const pedido = pedidoDoItem(id);
      return pedido ? comContexto(pedido, id) : null;
    },

    async atualizarStatusItem(id, de, para) {
      const pedido = pedidoDoItem(id);
      const item = pedido?.itens.find((i) => i.id === id);
      if (!pedido || item?.status !== de) return null;
      item.status = para;
      item.atualizadoEm = agora();
      return comContexto(pedido, id);
    },
  };

  return { comandaRepository, reservaRepository, pedidoRepository, comandas, reservas, pedidos };
}

/** Notificador que guarda os eventos publicados, para os testes conferirem. */
export function criarNotificadorEspiao() {
  const eventos = {
    pedidoCriado: [] as { setor: SetorPreparo; evento: PedidoCriadoEvento }[],
    itemStatus: [] as {
      destino: { mesaId: string; setor: SetorPreparo };
      evento: ItemStatusEvento;
    }[],
    itemPronto: [] as ItemProntoEvento[],
    mesaStatus: [] as MesaStatusEvento[],
  };
  const notificador: Notificador = {
    pedidoCriado: (setor, evento) => eventos.pedidoCriado.push({ setor, evento }),
    itemStatus: (destino, evento) => eventos.itemStatus.push({ destino, evento }),
    itemPronto: (evento) => eventos.itemPronto.push(evento),
    mesaStatus: (evento) => eventos.mesaStatus.push(evento),
  };
  return { notificador, eventos };
}
