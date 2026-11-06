import {
  STATUS_PREPARO,
  StatusChamado,
  StatusComanda,
  StatusItem,
  StatusMesa,
  StatusReserva,
  TipoChamado,
} from '@mesaon/shared';
import type {
  ChamadoAtendidoEvento,
  ChamadoNovoEvento,
  ComandaEncerradaEvento,
  ItemProntoEvento,
  ItemStatusEvento,
  MesaStatusEvento,
  PedidoCriadoEvento,
  SetorPreparo,
} from '@mesaon/shared';
import type { Notificador } from '../realtime/notificador';
import type { Chamado, ChamadoRepository } from '../modules/chamados/chamados.repository';
import type { Comanda, ComandaRepository } from '../modules/contas/comandas.repository';
import type { Mesa } from '../modules/mesas/mesas.repository';
import type {
  ItemComContexto,
  Pedido,
  PedidoRepository,
} from '../modules/pedidos/pedidos.repository';
import type { Reserva, ReservaRepository } from '../modules/reservas/reservas.repository';

export interface ReservaEmMemoria {
  id: string;
  mesaId: string;
  nomeCliente: string;
  dataHora: Date;
  status: StatusReserva;
  telefone?: string;
  pessoas?: number;
  criadaEm?: Date;
}

export type ChamadoEmMemoria = Omit<Chamado, 'mesaId' | 'mesaNumero'> & { atendidoPorId?: string };

export type ComandaEmMemoria = Comanda & {
  encerradaEm?: Date;
  formaPagamento?: string;
  totalCentavos?: number;
  encerradaPorId?: string;
};

export interface EstadoAtendimento {
  chamados?: ChamadoEmMemoria[];
  comandas?: ComandaEmMemoria[];
  reservas?: ReservaEmMemoria[];
  pedidos?: (Pedido & { comandaId: string })[];
}

/** Comandas, reservas e pedidos em memória, ligados ao mapa de mesas (abrir comanda ocupa a mesa). */
export function criarAtendimentoEmMemoria(
  mesas: Map<string, Mesa>,
  inicial: EstadoAtendimento = {},
) {
  const comandas = new Map<string, ComandaEmMemoria>(
    (inicial.comandas ?? []).map((c) => [c.id, { ...c }]),
  );
  const reservas = new Map((inicial.reservas ?? []).map((r) => [r.id, { ...r }]));
  const pedidos = new Map((inicial.pedidos ?? []).map((p) => [p.id, structuredClone(p)]));
  const chamados = new Map((inicial.chamados ?? []).map((c) => [c.id, { ...c }]));
  let relogio = Date.parse('2026-11-06T19:00:00Z');
  const agora = () => new Date((relogio += 1000));

  const naoEncerrada = (mesaId: string) =>
    [...comandas.values()].find(
      (c) => c.mesaId === mesaId && c.status !== StatusComanda.ENCERRADA,
    ) ?? null;

  const comandaRepository: ComandaRepository = {
    buscarPorId: async (id) => {
      const comanda = comandas.get(id);
      return comanda ? { ...comanda } : null;
    },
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
    async solicitarFechamento(comandaId, decidirMesa) {
      const comanda = comandas.get(comandaId);
      if (comanda?.status !== StatusComanda.ABERTA) return null;
      const mesa = mesas.get(comanda.mesaId)!;
      const statusMesa = decidirMesa(mesa.status);
      comanda.status = StatusComanda.FECHAMENTO_SOLICITADO;
      const chamado: ChamadoEmMemoria = {
        id: crypto.randomUUID(),
        comandaId,
        tipo: TipoChamado.FECHAMENTO,
        status: StatusChamado.ABERTO,
        criadoEm: agora(),
      };
      chamados.set(chamado.id, chamado);
      if (statusMesa) mesa.status = statusMesa;
      return { chamado: comMesa(chamado), statusMesa };
    },
    async encerrar(comandaId, { formaPagamento, encerradaPorId }, decidir) {
      const comanda = comandas.get(comandaId);
      if (!comanda) throw new Error(`Comanda ${comandaId} não existe`);
      const mesa = mesas.get(comanda.mesaId)!;
      const itens = [...pedidos.values()]
        .filter((p) => p.comandaId === comandaId)
        .sort((a, b) => a.criadoEm.getTime() - b.criadoEm.getTime())
        .flatMap((p) => structuredClone(p.itens));
      // Decide antes de gravar: um erro de domínio "desfaz" tudo, como a transação real.
      const { totalCentavos, statusMesa } = decidir({
        statusComanda: comanda.status,
        statusMesa: mesa.status,
        itens,
      });
      const encerradaEm = agora();
      const abertos = [...chamados.values()].filter(
        (c) => c.comandaId === comandaId && c.status === StatusChamado.ABERTO,
      );
      for (const chamado of abertos) {
        chamado.status = StatusChamado.ATENDIDO;
        chamado.atendidoPorId = encerradaPorId;
      }
      Object.assign(comanda, {
        status: StatusComanda.ENCERRADA,
        encerradaEm,
        formaPagamento,
        totalCentavos,
        encerradaPorId,
      });
      mesa.status = statusMesa;
      return {
        id: comandaId,
        mesaId: mesa.id,
        mesaNumero: mesa.numero,
        formaPagamento,
        totalCentavos,
        encerradaEm,
        chamadosAtendidos: abertos.map((c) => c.id),
      };
    },
  };

  const porHorario = (a: ReservaEmMemoria, b: ReservaEmMemoria) =>
    a.dataHora.getTime() - b.dataHora.getTime();
  const ativasDaMesa = (mesaId: string) =>
    [...reservas.values()]
      .filter((r) => r.mesaId === mesaId && r.status === StatusReserva.ATIVA)
      .sort(porHorario);
  const comoAtiva = ({ id, mesaId, nomeCliente, dataHora }: ReservaEmMemoria) => ({
    id,
    mesaId,
    nomeCliente,
    dataHora,
  });
  const comoReserva = (r: ReservaEmMemoria): Reserva => ({
    ...comoAtiva(r),
    mesaNumero: mesas.get(r.mesaId)!.numero,
    telefone: r.telefone ?? '11999990000',
    pessoas: r.pessoas ?? 2,
    status: r.status,
    criadaEm: r.criadaEm ?? new Date('2026-11-01T12:00:00Z'),
  });

  const reservaRepository: ReservaRepository = {
    buscarAtivaDaMesa: async (mesaId) => {
      const [primeira] = ativasDaMesa(mesaId);
      return primeira ? comoAtiva(primeira) : null;
    },
    listarAtivasDaMesa: async (mesaId) => ativasDaMesa(mesaId).map(comoAtiva),
    listarAtivasAte: async (ate) =>
      [...reservas.values()]
        .filter((r) => r.status === StatusReserva.ATIVA && r.dataHora <= ate)
        .sort(porHorario)
        .map(comoAtiva),
    listarPorPeriodo: async (inicio, fim) =>
      [...reservas.values()]
        .filter((r) => r.dataHora >= inicio && r.dataHora < fim)
        .sort(porHorario)
        .map(comoReserva),
    buscarPorId: async (id) => {
      const reserva = reservas.get(id);
      return reserva ? comoReserva(reserva) : null;
    },
    async criar(dados, validar) {
      const mesa = mesas.get(dados.mesaId);
      validar(mesa ? { ...mesa } : null, ativasDaMesa(dados.mesaId).map(comoAtiva));
      const reserva: ReservaEmMemoria = {
        ...dados,
        id: crypto.randomUUID(),
        status: StatusReserva.ATIVA,
        criadaEm: agora(),
      };
      reservas.set(reserva.id, reserva);
      return comoReserva(reserva);
    },
    async atualizarStatus(id, de, para) {
      const reserva = reservas.get(id);
      if (reserva?.status !== de) return null;
      reserva.status = para;
      return comoReserva(reserva);
    },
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

    listarProntos: async () =>
      [...pedidos.values()]
        .flatMap((p) =>
          p.itens.filter((i) => i.status === StatusItem.PRONTO).map((i) => comContexto(p, i.id)),
        )
        .sort((a, b) => a.atualizadoEm.getTime() - b.atualizadoEm.getTime()),
  };

  function comMesa(chamado: ChamadoEmMemoria): Chamado {
    const mesa = mesas.get(comandas.get(chamado.comandaId)!.mesaId)!;
    const { atendidoPorId: _atendidoPorId, ...dados } = chamado;
    return { ...dados, mesaId: mesa.id, mesaNumero: mesa.numero };
  }
  const abertoDaComanda = (comandaId: string, tipo: string) =>
    [...chamados.values()].find(
      (c) => c.comandaId === comandaId && c.tipo === tipo && c.status === StatusChamado.ABERTO,
    );

  const chamadoRepository: ChamadoRepository = {
    buscarPorId: async (id) => {
      const chamado = chamados.get(id);
      return chamado ? comMesa(chamado) : null;
    },
    buscarAbertoDaComanda: async (comandaId, tipo) => {
      const chamado = abertoDaComanda(comandaId, tipo);
      return chamado ? comMesa(chamado) : null;
    },
    listarAbertos: async () =>
      [...chamados.values()]
        .filter((c) => c.status === StatusChamado.ABERTO)
        .sort((a, b) => a.criadoEm.getTime() - b.criadoEm.getTime())
        .map(comMesa),
    async abrir({ comandaId, mesaId, tipo }, statusMesa) {
      if (abertoDaComanda(comandaId, tipo)) return null; // índice parcial
      const chamado: ChamadoEmMemoria = {
        id: crypto.randomUUID(),
        comandaId,
        tipo,
        status: StatusChamado.ABERTO,
        criadoEm: agora(),
      };
      chamados.set(chamado.id, chamado);
      if (statusMesa) mesas.get(mesaId)!.status = statusMesa;
      return comMesa(chamado);
    },
    async atender(id, atendidoPorId, decidir) {
      const chamado = chamados.get(id);
      if (chamado?.status !== StatusChamado.ABERTO) return null;
      chamado.status = StatusChamado.ATENDIDO;
      chamado.atendidoPorId = atendidoPorId;
      const comMesaAtual = comMesa(chamado);
      const mesa = mesas.get(comMesaAtual.mesaId)!;
      const chamadosAbertosRestantes = [...chamados.values()].filter(
        (c) => c.comandaId === chamado.comandaId && c.status === StatusChamado.ABERTO,
      ).length;
      const statusMesa = decidir({ statusMesa: mesa.status, chamadosAbertosRestantes });
      if (statusMesa) mesa.status = statusMesa;
      return { chamado: comMesaAtual, statusMesa };
    },
  };

  return {
    comandaRepository,
    reservaRepository,
    pedidoRepository,
    chamadoRepository,
    comandas,
    reservas,
    pedidos,
    chamados,
  };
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
    chamadoNovo: [] as ChamadoNovoEvento[],
    chamadoAtendido: [] as { mesaId: string; evento: ChamadoAtendidoEvento }[],
    mesaStatus: [] as MesaStatusEvento[],
    comandaEncerrada: [] as { mesaId: string; evento: ComandaEncerradaEvento }[],
  };
  const notificador: Notificador = {
    pedidoCriado: (setor, evento) => eventos.pedidoCriado.push({ setor, evento }),
    itemStatus: (destino, evento) => eventos.itemStatus.push({ destino, evento }),
    itemPronto: (evento) => eventos.itemPronto.push(evento),
    chamadoNovo: (evento) => eventos.chamadoNovo.push(evento),
    chamadoAtendido: (mesaId, evento) => eventos.chamadoAtendido.push({ mesaId, evento }),
    mesaStatus: (evento) => eventos.mesaStatus.push(evento),
    comandaEncerrada: (mesaId, evento) => eventos.comandaEncerrada.push({ mesaId, evento }),
  };
  return { notificador, eventos };
}
