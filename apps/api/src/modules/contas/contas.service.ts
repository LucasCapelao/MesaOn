import {
  ROTULO_STATUS_ITEM,
  StatusComanda,
  StatusItem,
  StatusMesa,
  TipoChamado,
  calcularConta,
  type ContaDTO,
  type ContaEncerradaDTO,
  type EncerrarContaDTO,
  type MesaResumoDTO,
} from '@mesaon/shared';
import { ConflitoDeEstado, NaoEncontrado, RegraDeNegocio } from '../../errors';
import type { Notificador } from '../../realtime/notificador';
import { buscarMesaDoCliente } from '../mesas/acesso.service';
import type { Mesa, MesaRepository } from '../mesas/mesas.repository';
import { assertTransicaoMesa } from '../mesas/transicoes';
import type { ItemPedido, PedidoRepository } from '../pedidos/pedidos.repository';
import type { ReservaRepository } from '../reservas/reservas.repository';
import { reservaSeguraMesa } from '../reservas/regras';
import type { Comanda, ComandaRepository } from './comandas.repository';

interface Dependencias {
  mesaRepository: MesaRepository;
  comandaRepository: ComandaRepository;
  pedidoRepository: PedidoRepository;
  reservaRepository: ReservaRepository;
  notificador: Notificador;
  /** RN11 — TAXA_SERVICO_PERCENTUAL */
  taxaServicoPercentual: number;
  agora?: () => Date;
}

/** Como o garçom identifica a conta: QR Code lido ou chamado escolhido na lista (UC13-A1). */
export type IdentificacaoConta = { tokenMesa: string } | { comandaId: string };

const contaNaoEncontrada = () =>
  new NaoEncontrado('CONTA_NAO_ENCONTRADA', 'Não há conta aberta nesta mesa.');
const contaJaEncerrada = () =>
  new ConflitoDeEstado('CONTA_JA_ENCERRADA', 'Esta conta já foi encerrada.');

const pendente = (item: { status: StatusItem }) =>
  item.status !== StatusItem.ENTREGUE && item.status !== StatusItem.CANCELADO;

// UC07 — Consultar conta, UC08 — Solicitar fechamento, UC13 — Encerrar conta, UC14 — Liberar mesa
// (RF10, RF11, RF20, RF21, RN04, RN08–RN12)
export function criarContasService(deps: Dependencias) {
  const {
    mesaRepository,
    comandaRepository,
    pedidoRepository,
    reservaRepository,
    notificador,
    taxaServicoPercentual,
    agora = () => new Date(),
  } = deps;

  async function montarConta(comanda: Comanda, mesaNumero: number): Promise<ContaDTO> {
    const pedidos = await pedidoRepository.listarDaComanda(comanda.id);
    const itens = pedidos.flatMap((p) => p.itens).filter((i) => i.status !== StatusItem.CANCELADO);
    return {
      comandaId: comanda.id,
      mesaNumero,
      statusComanda: comanda.status,
      itens: itens.map((i) => ({
        id: i.id,
        nomeProduto: i.nomeProduto,
        quantidade: i.quantidade,
        precoUnitCentavos: i.precoUnitCentavos,
        totalCentavos: i.quantidade * i.precoUnitCentavos,
        removidos: i.removidos,
        adicionais: i.adicionais,
        status: i.status,
      })),
      ...calcularConta(itens, taxaServicoPercentual),
      taxaServicoPercentual,
      itensPendentes: itens.filter(pendente).length,
    };
  }

  /** Mesa do cliente e a comanda não encerrada dela. */
  async function comandaDoCliente(token: string) {
    const mesa = await buscarMesaDoCliente(mesaRepository, token);
    const comanda = await comandaRepository.buscarNaoEncerradaDaMesa(mesa.id);
    if (!comanda) throw contaNaoEncontrada();
    return { mesa, comanda };
  }

  /** Conta que o garçom vai encerrar, pelo QR Code ou pela comanda do chamado. */
  async function comandaParaGarcom(
    id: IdentificacaoConta,
  ): Promise<{ mesa: Mesa; comanda: Comanda }> {
    if ('tokenMesa' in id) {
      const mesa = await mesaRepository.buscarPorToken(id.tokenMesa);
      if (!mesa?.ativa) {
        throw new NaoEncontrado('MESA_NAO_ENCONTRADA', 'Este QR Code não é de uma mesa ativa.');
      }
      const comanda = await comandaRepository.buscarNaoEncerradaDaMesa(mesa.id);
      if (!comanda) {
        throw new NaoEncontrado(
          'CONTA_NAO_ENCONTRADA',
          `A mesa ${mesa.numero} não tem conta aberta.`,
        );
      }
      return { mesa, comanda };
    }
    const comanda = await comandaRepository.buscarPorId(id.comandaId);
    if (!comanda) throw contaNaoEncontrada();
    if (comanda.status === StatusComanda.ENCERRADA) throw contaJaEncerrada();
    const mesa = await mesaRepository.buscarPorId(comanda.mesaId);
    if (!mesa) throw new Error(`Mesa ${comanda.mesaId} da comanda ${comanda.id} não existe`);
    return { mesa, comanda };
  }

  /** RN09: lista os itens não entregues no erro, para o garçom resolver (UC13-E1). */
  function itensPendentes(itens: ItemPedido[]) {
    const pendentes = itens.filter(pendente);
    const n = pendentes.length;
    return new RegraDeNegocio(
      'ITENS_PENDENTES',
      `${n === 1 ? 'Há 1 item não entregue' : `Há ${n} itens não entregues`}. Entregue ou cancele antes de encerrar a conta.`,
      Object.fromEntries(
        pendentes.map((i) => [
          `itens.${i.id}`,
          `${i.quantidade}× ${i.nomeProduto}: ${ROTULO_STATUS_ITEM[i.status]}`,
        ]),
      ),
    );
  }

  return {
    /** UC07 — Conta da mesa: itens, subtotal, taxa de serviço e total (RF10, RN11). */
    async consultar(token: string): Promise<ContaDTO> {
      const { mesa, comanda } = await comandaDoCliente(token);
      return montarConta(comanda, mesa.numero);
    },

    /**
     * UC08 — Cliente pede a conta: comanda em Fechamento solicitado (RN04), chamado de
     * FECHAMENTO e mesa em Aguardando atendimento (RN08). Pedir de novo devolve a conta.
     */
    async solicitarFechamento(token: string): Promise<{ conta: ContaDTO; novo: boolean }> {
      const { mesa, comanda } = await comandaDoCliente(token);
      if (comanda.status === StatusComanda.ABERTA) {
        const atual = await montarConta(comanda, mesa.numero);
        if (atual.itens.length === 0) {
          throw new RegraDeNegocio('CONTA_VAZIA', 'Faça um pedido antes de pedir a conta.');
        }
      }

      const resultado =
        comanda.status === StatusComanda.ABERTA
          ? await comandaRepository.solicitarFechamento(comanda.id, (statusMesa) => {
              if (statusMesa === StatusMesa.AGUARDANDO_ATENDIMENTO) return null;
              assertTransicaoMesa(statusMesa, StatusMesa.AGUARDANDO_ATENDIMENTO);
              return StatusMesa.AGUARDANDO_ATENDIMENTO;
            })
          : null;

      // Recalcula depois da transação: um pedido pode ter entrado antes da trava.
      const conta = await montarConta(
        { ...comanda, status: StatusComanda.FECHAMENTO_SOLICITADO },
        mesa.numero,
      );
      if (!resultado) return { conta, novo: false }; // já pedida (inclusive ao mesmo tempo)

      notificador.chamadoNovo({
        chamadoId: resultado.chamado.id,
        mesaNumero: mesa.numero,
        tipo: TipoChamado.FECHAMENTO,
        totalCentavos: conta.totalCentavos,
      });
      if (resultado.statusMesa) {
        notificador.mesaStatus({
          mesaId: mesa.id,
          numero: mesa.numero,
          status: resultado.statusMesa,
        });
      }
      return { conta, novo: true };
    },

    /** UC13 passo 4 — resumo da conta depois de ler o QR Code (ou escolher o chamado). */
    async contaParaGarcom(id: IdentificacaoConta): Promise<ContaDTO> {
      const { mesa, comanda } = await comandaParaGarcom(id);
      return montarConta(comanda, mesa.numero);
    },

    /**
     * UC13 — Encerra a conta paga: exige todos os itens entregues ou cancelados (RN09), congela
     * o total, atende os chamados abertos e põe a mesa em Aguardando limpeza (RN10).
     */
    async encerrar(
      { formaPagamento, ...id }: EncerrarContaDTO,
      garcom: { id: string },
    ): Promise<ContaEncerradaDTO> {
      const identificacao: IdentificacaoConta =
        id.tokenMesa !== undefined ? { tokenMesa: id.tokenMesa } : { comandaId: id.comandaId! };
      const { comanda } = await comandaParaGarcom(identificacao);

      const encerrada = await comandaRepository.encerrar(
        comanda.id,
        { formaPagamento, encerradaPorId: garcom.id },
        (situacao) => {
          if (situacao.statusComanda === StatusComanda.ENCERRADA) throw contaJaEncerrada();
          if (situacao.itens.some(pendente)) throw itensPendentes(situacao.itens);
          assertTransicaoMesa(situacao.statusMesa, StatusMesa.AGUARDANDO_LIMPEZA);
          return {
            totalCentavos: calcularConta(situacao.itens, taxaServicoPercentual).totalCentavos,
            statusMesa: StatusMesa.AGUARDANDO_LIMPEZA,
          };
        },
      );

      for (const chamadoId of encerrada.chamadosAtendidos) {
        notificador.chamadoAtendido(encerrada.mesaId, { chamadoId });
      }
      notificador.mesaStatus({
        mesaId: encerrada.mesaId,
        numero: encerrada.mesaNumero,
        status: StatusMesa.AGUARDANDO_LIMPEZA,
      });
      notificador.comandaEncerrada(encerrada.mesaId, { comandaId: encerrada.id });

      return {
        comandaId: encerrada.id,
        mesaNumero: encerrada.mesaNumero,
        formaPagamento: encerrada.formaPagamento,
        totalCentavos: encerrada.totalCentavos,
        encerradaEm: encerrada.encerradaEm.toISOString(),
      };
    },

    /**
     * UC14 — Mesa limpa: Aguardando limpeza → Livre, ou Reservada se houver reserva na janela
     * de RN12 (UC14-A1).
     */
    async liberarMesa(mesaId: string): Promise<MesaResumoDTO> {
      const mesa = await mesaRepository.buscarPorId(mesaId);
      if (!mesa) throw new NaoEncontrado('MESA_NAO_ENCONTRADA', 'Mesa não encontrada.');

      const instante = agora();
      const reservas = await reservaRepository.listarAtivasDaMesa(mesa.id);
      const novo = reservas.some((r) => reservaSeguraMesa(r.dataHora, instante))
        ? StatusMesa.RESERVADA
        : StatusMesa.LIVRE;
      assertTransicaoMesa(mesa.status, novo);

      const atualizada = await mesaRepository.atualizarStatus(mesa.id, mesa.status, novo);
      if (!atualizada) {
        throw new ConflitoDeEstado(
          'TRANSICAO_INVALIDA',
          `A mesa ${mesa.numero} acabou de ser alterada por outra pessoa.`,
        );
      }
      notificador.mesaStatus({ mesaId: mesa.id, numero: mesa.numero, status: novo });
      return {
        id: atualizada.id,
        numero: atualizada.numero,
        capacidade: atualizada.capacidade,
        status: atualizada.status,
      };
    },
  };
}

export type ContasService = ReturnType<typeof criarContasService>;
