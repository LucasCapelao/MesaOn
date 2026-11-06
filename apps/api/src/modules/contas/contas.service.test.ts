import {
  FormaPagamento,
  SetorPreparo,
  StatusChamado,
  StatusComanda,
  StatusItem,
  StatusMesa,
  StatusReserva,
  TipoChamado,
} from '@mesaon/shared';
import { describe, expect, it } from 'vitest';
import { criarNotificadorEspiao, type EstadoAtendimento } from '../../testes/atendimentoEmMemoria';
import { criarRepositoriosEmMemoria } from '../../testes/fakes';
import { novaMesa } from '../../testes/mesasEmMemoria';
import { criarAcessoMesaService } from '../mesas/acesso.service';
import type { ItemPedido } from '../pedidos/pedidos.repository';
import { criarPedidosService } from '../pedidos/pedidos.service';
import { criarContasService } from './contas.service';

const garcom = { id: 'u-garcom' };
const AGORA = new Date('2026-11-06T20:00:00Z');

function item(dados: Partial<ItemPedido> & { id: string }): ItemPedido {
  return {
    produtoId: 'p-1',
    nomeProduto: 'Risoto',
    setorPreparo: SetorPreparo.COZINHA,
    quantidade: 1,
    precoUnitCentavos: 4290,
    removidos: [],
    adicionais: [],
    observacao: null,
    status: StatusItem.ENTREGUE,
    atualizadoEm: AGORA,
    ...dados,
  };
}

function montar(
  opcoes: {
    statusMesa?: StatusMesa;
    statusComanda?: StatusComanda;
    itens?: ItemPedido[];
    atendimento?: Omit<EstadoAtendimento, 'comandas' | 'pedidos'>;
    taxa?: number;
  } = {},
) {
  const {
    statusMesa = StatusMesa.OCUPADA,
    statusComanda = StatusComanda.ABERTA,
    itens = [
      item({ id: 'i-1', quantidade: 2, precoUnitCentavos: 1500 }),
      item({ id: 'i-2', precoUnitCentavos: 4290 }),
      item({ id: 'i-3', quantidade: 3, precoUnitCentavos: 900, status: StatusItem.CANCELADO }),
    ],
    atendimento = {},
    taxa = 10,
  } = opcoes;
  const dados = criarRepositoriosEmMemoria({
    mesas: [
      novaMesa({ numero: 3, token: 'tk-3', status: statusMesa }),
      novaMesa({ numero: 4, token: 'tk-4', status: StatusMesa.LIVRE }),
      novaMesa({ numero: 5, token: 'tk-5', status: StatusMesa.AGUARDANDO_LIMPEZA }),
    ],
    atendimento: {
      ...atendimento,
      comandas: [{ id: 'c-3', mesaId: 'mesa-3', status: statusComanda, abertaEm: AGORA }],
      pedidos: [{ id: 'ped-1', comandaId: 'c-3', criadoEm: AGORA, itens }],
    },
  });
  const espiao = criarNotificadorEspiao();
  const deps = { ...dados.repositorios, notificador: espiao.notificador };
  return {
    service: criarContasService({ ...deps, taxaServicoPercentual: taxa, agora: () => AGORA }),
    pedidos: criarPedidosService(deps),
    acesso: criarAcessoMesaService(deps),
    eventos: espiao.eventos,
    mesas: dados.mesas,
    atendimento: dados.atendimento,
  };
}

describe('contasService.consultar (UC07, RF10, RN11)', () => {
  it('lista os itens não cancelados com subtotal, taxa de 10% e total', async () => {
    const { service } = montar();

    const conta = await service.consultar('tk-3');

    expect(conta).toMatchObject({
      comandaId: 'c-3',
      mesaNumero: 3,
      statusComanda: 'ABERTA',
      subtotalCentavos: 7290,
      taxaServicoPercentual: 10,
      taxaServicoCentavos: 729,
      totalCentavos: 8019,
      itensPendentes: 0,
    });
    expect(conta.itens.map((i) => [i.id, i.totalCentavos])).toEqual([
      ['i-1', 3000],
      ['i-2', 4290],
    ]);
  });

  it('usa o percentual configurado e conta os itens ainda não entregues', async () => {
    const { service } = montar({
      taxa: 12,
      itens: [
        item({ id: 'a', precoUnitCentavos: 1000, status: StatusItem.EM_PREPARO }),
        item({ id: 'b', precoUnitCentavos: 1000, status: StatusItem.PRONTO }),
        item({ id: 'c', precoUnitCentavos: 1000 }),
      ],
    });

    const conta = await service.consultar('tk-3');

    expect(conta).toMatchObject({
      taxaServicoCentavos: 360,
      totalCentavos: 3360,
      itensPendentes: 2,
    });
  });

  it('mesa sem conta aberta → CONTA_NAO_ENCONTRADA; QR inválido → MESA_NAO_ENCONTRADA', async () => {
    const { service } = montar();
    await expect(service.consultar('tk-4')).rejects.toMatchObject({
      codigo: 'CONTA_NAO_ENCONTRADA',
      status: 404,
    });
    await expect(service.consultar('nao-existe')).rejects.toMatchObject({
      codigo: 'MESA_NAO_ENCONTRADA',
    });
  });
});

describe('contasService.solicitarFechamento (UC08, RF11, RN04, RN08)', () => {
  it('põe a comanda em fechamento, abre o chamado de conta e avisa garçons com o total', async () => {
    const { service, mesas, atendimento, eventos } = montar();

    const { conta, novo } = await service.solicitarFechamento('tk-3');

    expect(novo).toBe(true);
    expect(conta).toMatchObject({ statusComanda: 'FECHAMENTO_SOLICITADO', totalCentavos: 8019 });
    expect(atendimento.comandas.get('c-3')!.status).toBe(StatusComanda.FECHAMENTO_SOLICITADO);
    const [chamado] = [...atendimento.chamados.values()];
    expect(chamado).toMatchObject({ tipo: 'FECHAMENTO', status: 'ABERTO', comandaId: 'c-3' });
    expect(mesas.get('mesa-3')!.status).toBe(StatusMesa.AGUARDANDO_ATENDIMENTO);
    expect(eventos.chamadoNovo).toEqual([
      { chamadoId: chamado!.id, mesaNumero: 3, tipo: 'FECHAMENTO', totalCentavos: 8019 },
    ]);
    expect(eventos.mesaStatus).toEqual([
      { mesaId: 'mesa-3', numero: 3, status: 'AGUARDANDO_ATENDIMENTO' },
    ]);
  });

  it('pedir de novo devolve a conta, sem duplicar o chamado nem notificar', async () => {
    const { service, atendimento, eventos } = montar();
    await service.solicitarFechamento('tk-3');

    const segunda = await service.solicitarFechamento('tk-3');

    expect(segunda.novo).toBe(false);
    expect(segunda.conta.statusComanda).toBe('FECHAMENTO_SOLICITADO');
    expect(atendimento.chamados.size).toBe(1);
    expect(eventos.chamadoNovo).toHaveLength(1);
  });

  it('com um chamado comum aberto, a mesa já está aguardando e não muda', async () => {
    const { service, mesas, eventos } = montar({ statusMesa: StatusMesa.AGUARDANDO_ATENDIMENTO });

    await service.solicitarFechamento('tk-3');

    expect(mesas.get('mesa-3')!.status).toBe(StatusMesa.AGUARDANDO_ATENDIMENTO);
    expect(eventos.chamadoNovo).toHaveLength(1);
    expect(eventos.mesaStatus).toEqual([]);
  });

  it('aceita o pedido com itens ainda em preparo (UC08-E1, o garçom trata antes de encerrar)', async () => {
    const { service } = montar({ itens: [item({ id: 'a', status: StatusItem.EM_PREPARO })] });

    const { conta } = await service.solicitarFechamento('tk-3');

    expect(conta.itensPendentes).toBe(1);
  });

  it('sem nenhum item (ou só cancelados) → CONTA_VAZIA', async () => {
    const { service, atendimento } = montar({
      itens: [item({ id: 'a', status: StatusItem.CANCELADO })],
    });

    await expect(service.solicitarFechamento('tk-3')).rejects.toMatchObject({
      codigo: 'CONTA_VAZIA',
      status: 422,
    });
    expect(atendimento.comandas.get('c-3')!.status).toBe(StatusComanda.ABERTA);
  });

  it('RN04: depois do pedido de conta, a comanda não aceita novos pedidos', async () => {
    const { service, pedidos } = montar();
    await service.solicitarFechamento('tk-3');

    await expect(
      pedidos.criarPedido('tk-3', {
        itens: [{ produtoId: 'p-1', quantidade: 1, removidos: [], adicionaisIds: [] }],
      }),
    ).rejects.toMatchObject({ codigo: 'PEDIDO_NAO_PERMITIDO' });
  });

  it('mesa sem conta aberta → CONTA_NAO_ENCONTRADA', async () => {
    const { service } = montar();
    await expect(service.solicitarFechamento('tk-4')).rejects.toMatchObject({
      codigo: 'CONTA_NAO_ENCONTRADA',
    });
  });
});

describe('contasService.contaParaGarcom (UC13 passo 4, UC13-A1)', () => {
  it('encontra a conta pelo QR Code e pela comanda do chamado', async () => {
    const { service } = montar();

    expect(await service.contaParaGarcom({ tokenMesa: 'tk-3' })).toMatchObject({
      comandaId: 'c-3',
      mesaNumero: 3,
    });
    expect(await service.contaParaGarcom({ comandaId: 'c-3' })).toMatchObject({ mesaNumero: 3 });
  });

  it('avisa quando o QR Code não é de mesa ativa, a mesa não tem conta ou a conta já foi encerrada', async () => {
    const { service } = montar({ statusComanda: StatusComanda.ENCERRADA });

    await expect(service.contaParaGarcom({ tokenMesa: 'xyz' })).rejects.toMatchObject({
      codigo: 'MESA_NAO_ENCONTRADA',
      message: 'Este QR Code não é de uma mesa ativa.',
    });
    await expect(service.contaParaGarcom({ tokenMesa: 'tk-4' })).rejects.toMatchObject({
      codigo: 'CONTA_NAO_ENCONTRADA',
      message: 'A mesa 4 não tem conta aberta.',
    });
    await expect(service.contaParaGarcom({ comandaId: 'c-3' })).rejects.toMatchObject({
      codigo: 'CONTA_JA_ENCERRADA',
      status: 409,
    });
    await expect(service.contaParaGarcom({ comandaId: 'nao-existe' })).rejects.toMatchObject({
      codigo: 'CONTA_NAO_ENCONTRADA',
    });
  });
});

describe('contasService.encerrar (UC13, RF20, RN09, RN10)', () => {
  const comPedidoDeConta = () =>
    montar({
      statusMesa: StatusMesa.AGUARDANDO_ATENDIMENTO,
      statusComanda: StatusComanda.FECHAMENTO_SOLICITADO,
      atendimento: {
        chamados: [
          {
            id: 'ch-fech',
            comandaId: 'c-3',
            tipo: TipoChamado.FECHAMENTO,
            status: StatusChamado.ABERTO,
            criadoEm: AGORA,
          },
          {
            id: 'ch-comum',
            comandaId: 'c-3',
            tipo: TipoChamado.CHAMADO,
            status: StatusChamado.ABERTO,
            criadoEm: AGORA,
          },
        ],
      },
    });

  it('encerra, congela o total, atende os chamados e põe a mesa em Aguardando limpeza', async () => {
    const { service, mesas, atendimento, eventos } = comPedidoDeConta();

    const encerrada = await service.encerrar(
      { tokenMesa: 'tk-3', formaPagamento: FormaPagamento.PIX },
      garcom,
    );

    expect(encerrada).toMatchObject({
      comandaId: 'c-3',
      mesaNumero: 3,
      formaPagamento: 'PIX',
      totalCentavos: 8019,
    });
    expect(atendimento.comandas.get('c-3')).toMatchObject({
      status: 'ENCERRADA',
      formaPagamento: 'PIX',
      totalCentavos: 8019,
      encerradaPorId: 'u-garcom',
    });
    expect([...atendimento.chamados.values()].map((c) => [c.status, c.atendidoPorId])).toEqual([
      ['ATENDIDO', 'u-garcom'],
      ['ATENDIDO', 'u-garcom'],
    ]);
    expect(mesas.get('mesa-3')!.status).toBe(StatusMesa.AGUARDANDO_LIMPEZA);
    expect(eventos.chamadoAtendido.map((e) => e.evento.chamadoId).sort()).toEqual([
      'ch-comum',
      'ch-fech',
    ]);
    expect(eventos.mesaStatus).toEqual([
      { mesaId: 'mesa-3', numero: 3, status: 'AGUARDANDO_LIMPEZA' },
    ]);
    expect(eventos.comandaEncerrada).toEqual([{ mesaId: 'mesa-3', evento: { comandaId: 'c-3' } }]);
  });

  it('encerra pela comanda do chamado quando o QR Code não lê (UC13-A1)', async () => {
    const { service, mesas } = comPedidoDeConta();

    await service.encerrar({ comandaId: 'c-3', formaPagamento: FormaPagamento.DINHEIRO }, garcom);

    expect(mesas.get('mesa-3')!.status).toBe(StatusMesa.AGUARDANDO_LIMPEZA);
  });

  it('também encerra uma conta Aberta, sem pedido de conta (pré-condição do UC13)', async () => {
    const { service, mesas, eventos } = montar();

    await service.encerrar(
      { tokenMesa: 'tk-3', formaPagamento: FormaPagamento.CARTAO_CREDITO },
      garcom,
    );

    expect(mesas.get('mesa-3')!.status).toBe(StatusMesa.AGUARDANDO_LIMPEZA);
    expect(eventos.chamadoAtendido).toEqual([]);
  });

  it('RN09: com item não entregue, recusa listando os pendentes e não muda nada', async () => {
    const { service, mesas, atendimento, eventos } = montar({
      itens: [
        item({ id: 'i-ok' }),
        item({ id: 'i-preparo', nomeProduto: 'Risoto', status: StatusItem.EM_PREPARO }),
        item({ id: 'i-pronto', nomeProduto: 'Suco', quantidade: 2, status: StatusItem.PRONTO }),
      ],
    });

    await expect(
      service.encerrar({ tokenMesa: 'tk-3', formaPagamento: FormaPagamento.PIX }, garcom),
    ).rejects.toMatchObject({
      codigo: 'ITENS_PENDENTES',
      status: 422,
      message: 'Há 2 itens não entregues. Entregue ou cancele antes de encerrar a conta.',
      campos: {
        'itens.i-preparo': '1× Risoto: Em preparo',
        'itens.i-pronto': '2× Suco: Pronto',
      },
    });
    expect(atendimento.comandas.get('c-3')!.status).toBe(StatusComanda.ABERTA);
    expect(mesas.get('mesa-3')!.status).toBe(StatusMesa.OCUPADA);
    expect(eventos.comandaEncerrada).toEqual([]);
  });

  it('conta já encerrada → CONTA_JA_ENCERRADA', async () => {
    const { service } = comPedidoDeConta();
    await service.encerrar({ comandaId: 'c-3', formaPagamento: FormaPagamento.PIX }, garcom);

    await expect(
      service.encerrar({ comandaId: 'c-3', formaPagamento: FormaPagamento.PIX }, garcom),
    ).rejects.toMatchObject({ codigo: 'CONTA_JA_ENCERRADA' });
    await expect(
      service.encerrar({ tokenMesa: 'tk-3', formaPagamento: FormaPagamento.PIX }, garcom),
    ).rejects.toMatchObject({ codigo: 'CONTA_NAO_ENCONTRADA' });
  });

  it('RN03: depois do encerramento, o QR Code da mesa não abre nova comanda até a limpeza', async () => {
    const { service, acesso } = comPedidoDeConta();
    await service.encerrar({ tokenMesa: 'tk-3', formaPagamento: FormaPagamento.PIX }, garcom);

    await expect(acesso.acessar('tk-3', {})).rejects.toMatchObject({ codigo: 'MESA_EM_LIMPEZA' });
  });
});

describe('contasService.liberarMesa (UC14, RF21, RN10, RN12)', () => {
  const reserva = (minutosDepois: number, status: StatusReserva = StatusReserva.ATIVA) => ({
    atendimento: {
      reservas: [
        {
          id: 'r-1',
          mesaId: 'mesa-5',
          nomeCliente: 'Ana',
          dataHora: new Date(AGORA.getTime() + minutosDepois * 60_000),
          status,
        },
      ],
    },
  });

  it('mesa limpa fica Livre e o salão é avisado', async () => {
    const { service, mesas, eventos } = montar();

    const mesa = await service.liberarMesa('mesa-5');

    expect(mesa).toEqual({ id: 'mesa-5', numero: 5, capacidade: 4, status: 'LIVRE' });
    expect(mesas.get('mesa-5')!.status).toBe(StatusMesa.LIVRE);
    expect(eventos.mesaStatus).toEqual([{ mesaId: 'mesa-5', numero: 5, status: 'LIVRE' }]);
  });

  it('com reserva nos próximos 30 minutos, fica Reservada (UC14-A1)', async () => {
    const { service } = montar(reserva(20));
    expect((await service.liberarMesa('mesa-5')).status).toBe('RESERVADA');
  });

  it('considera qualquer reserva ativa na janela, não só a mais antiga', async () => {
    const r = (id: string, minutos: number) => ({
      id,
      mesaId: 'mesa-5',
      nomeCliente: 'Ana',
      dataHora: new Date(AGORA.getTime() + minutos * 60_000),
      status: StatusReserva.ATIVA,
    });
    // A das −40 min ainda não foi expirada pela rotina; a das +20 min segura a mesa.
    const { service } = montar({ atendimento: { reservas: [r('velha', -40), r('proxima', 20)] } });
    expect((await service.liberarMesa('mesa-5')).status).toBe('RESERVADA');
  });

  it('reserva distante, expirada ou cancelada não segura a mesa', async () => {
    expect((await montar(reserva(90)).service.liberarMesa('mesa-5')).status).toBe('LIVRE');
    expect((await montar(reserva(-30)).service.liberarMesa('mesa-5')).status).toBe('LIVRE');
    expect(
      (await montar(reserva(10, StatusReserva.CANCELADA)).service.liberarMesa('mesa-5')).status,
    ).toBe('LIVRE');
  });

  it('só libera mesa em Aguardando limpeza', async () => {
    const { service, eventos } = montar();

    await expect(service.liberarMesa('mesa-3')).rejects.toMatchObject({
      codigo: 'TRANSICAO_INVALIDA',
      status: 409,
    });
    await expect(service.liberarMesa('nao-existe')).rejects.toMatchObject({
      codigo: 'MESA_NAO_ENCONTRADA',
    });
    expect(eventos.mesaStatus).toEqual([]);
  });

  it('dois garçons ao mesmo tempo: o segundo é avisado', async () => {
    const { service } = montar();
    const resultados = await Promise.allSettled([
      service.liberarMesa('mesa-5'),
      service.liberarMesa('mesa-5'),
    ]);

    expect(resultados.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
  });
});
