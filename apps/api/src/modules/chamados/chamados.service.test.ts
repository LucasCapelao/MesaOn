import { SetorPreparo, StatusComanda, StatusItem, StatusMesa, TipoChamado } from '@mesaon/shared';
import { describe, expect, it } from 'vitest';
import { criarNotificadorEspiao } from '../../testes/atendimentoEmMemoria';
import { novoProduto } from '../../testes/cardapioEmMemoria';
import { criarRepositoriosEmMemoria } from '../../testes/fakes';
import { novaMesa } from '../../testes/mesasEmMemoria';
import { criarPedidosService } from '../pedidos/pedidos.service';
import { criarPreparoService } from '../pedidos/preparo.service';
import { criarChamadosService } from './chamados.service';

const garcom = { id: 'u-garcom' };

function montar(
  opcoes: { statusMesa?: StatusMesa; comComanda?: boolean; fechamentoAberto?: boolean } = {},
) {
  const { statusMesa = StatusMesa.OCUPADA, comComanda = true, fechamentoAberto = false } = opcoes;
  const dados = criarRepositoriosEmMemoria({
    mesas: [
      novaMesa({ numero: 3, token: 'tk-3', status: statusMesa }),
      novaMesa({ numero: 8, token: 'tk-8', status: StatusMesa.AGUARDANDO_LIMPEZA }),
      novaMesa({ numero: 9, token: 'tk-9', status: StatusMesa.AGUARDANDO_LIMPEZA, ativa: false }),
    ],
    cardapio: { categorias: [], produtos: [novoProduto({ id: 'p-1', nome: 'Risoto' })] },
    atendimento: {
      comandas: comComanda
        ? [{ id: 'c-3', mesaId: 'mesa-3', status: StatusComanda.ABERTA, abertaEm: new Date() }]
        : [],
      chamados: fechamentoAberto
        ? [
            {
              id: 'ch-fech',
              comandaId: 'c-3',
              tipo: TipoChamado.FECHAMENTO,
              status: 'ABERTO',
              criadoEm: new Date('2026-11-06T18:00:00Z'),
            },
          ]
        : [],
    },
  });
  const espiao = criarNotificadorEspiao();
  const deps = { ...dados.repositorios, notificador: espiao.notificador };
  return {
    service: criarChamadosService(deps),
    pedidos: criarPedidosService(deps),
    preparo: criarPreparoService({ ...deps, limiteAtrasoMinutos: 20 }),
    eventos: espiao.eventos,
    mesa: dados.mesas.get('mesa-3')!,
    atendimento: dados.atendimento,
  };
}

describe('chamadosService.chamarGarcom (UC06, RF09, RN08)', () => {
  it('abre o chamado, põe a mesa em Aguardando atendimento e avisa garçons e salão', async () => {
    const { service, mesa, eventos } = montar();

    const { chamado, novo } = await service.chamarGarcom('tk-3');

    expect(novo).toBe(true);
    expect(chamado).toMatchObject({ mesaNumero: 3, tipo: 'CHAMADO', status: 'ABERTO' });
    expect(mesa.status).toBe(StatusMesa.AGUARDANDO_ATENDIMENTO);
    expect(eventos.chamadoNovo).toEqual([
      { chamadoId: chamado.id, mesaNumero: 3, tipo: 'CHAMADO' },
    ]);
    expect(eventos.mesaStatus).toEqual([
      { mesaId: 'mesa-3', numero: 3, status: 'AGUARDANDO_ATENDIMENTO' },
    ]);
  });

  it('chamar de novo devolve o mesmo chamado, sem duplicar nem notificar', async () => {
    const { service, eventos, atendimento } = montar();

    const primeiro = await service.chamarGarcom('tk-3');
    const segundo = await service.chamarGarcom('tk-3');

    expect(segundo).toEqual({ chamado: primeiro.chamado, novo: false });
    expect(atendimento.chamados.size).toBe(1);
    expect(eventos.chamadoNovo).toHaveLength(1);
  });

  it('com a mesa já aguardando (pedido de conta), não muda o status', async () => {
    const { service, eventos } = montar({
      statusMesa: StatusMesa.AGUARDANDO_ATENDIMENTO,
      fechamentoAberto: true,
    });

    await service.chamarGarcom('tk-3');

    expect(eventos.chamadoNovo).toHaveLength(1);
    expect(eventos.mesaStatus).toEqual([]);
  });

  it('sem comanda aberta: CHAMADO_NAO_PERMITIDO', async () => {
    const { service } = montar({ comComanda: false });

    await expect(service.chamarGarcom('tk-3')).rejects.toMatchObject({
      status: 409,
      codigo: 'CHAMADO_NAO_PERMITIDO',
    });
  });

  it('token inválido: MESA_NAO_ENCONTRADA', async () => {
    const { service } = montar();

    await expect(service.chamarGarcom('x')).rejects.toMatchObject({
      codigo: 'MESA_NAO_ENCONTRADA',
    });
  });
});

describe('chamadosService.atender (UC11, RF18, RN08)', () => {
  it('atende e devolve a mesa para Ocupada', async () => {
    const { service, mesa, eventos } = montar();
    const { chamado } = await service.chamarGarcom('tk-3');

    const atendido = await service.atender(chamado.id, garcom);

    expect(atendido.status).toBe('ATENDIDO');
    expect(mesa.status).toBe(StatusMesa.OCUPADA);
    expect(eventos.chamadoAtendido).toEqual([
      { mesaId: 'mesa-3', evento: { chamadoId: chamado.id } },
    ]);
    expect(eventos.mesaStatus.at(-1)).toEqual({ mesaId: 'mesa-3', numero: 3, status: 'OCUPADA' });
  });

  it('com pedido de conta ainda aberto, a mesa continua Aguardando atendimento (RN08)', async () => {
    const { service, mesa, eventos } = montar({
      statusMesa: StatusMesa.AGUARDANDO_ATENDIMENTO,
      fechamentoAberto: true,
    });
    const { chamado } = await service.chamarGarcom('tk-3');

    await service.atender(chamado.id, garcom);

    expect(mesa.status).toBe(StatusMesa.AGUARDANDO_ATENDIMENTO);
    expect(eventos.mesaStatus).toEqual([]);
  });

  it('dois garçons ao mesmo tempo: o segundo recebe CHAMADO_JA_ATENDIDO', async () => {
    const { service, eventos } = montar();
    const { chamado } = await service.chamarGarcom('tk-3');

    const resultados = await Promise.allSettled([
      service.atender(chamado.id, garcom),
      service.atender(chamado.id, { id: 'outro' }),
    ]);

    expect(resultados.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(eventos.chamadoAtendido).toHaveLength(1);
  });

  it('chamado já atendido: 409', async () => {
    const { service } = montar();
    const { chamado } = await service.chamarGarcom('tk-3');
    await service.atender(chamado.id, garcom);

    await expect(service.atender(chamado.id, garcom)).rejects.toMatchObject({
      status: 409,
      codigo: 'CHAMADO_JA_ATENDIDO',
    });
  });

  it('pedido de conta não é atendido por aqui (UC13)', async () => {
    const { service } = montar({
      statusMesa: StatusMesa.AGUARDANDO_ATENDIMENTO,
      fechamentoAberto: true,
    });

    await expect(service.atender('ch-fech', garcom)).rejects.toMatchObject({
      status: 422,
      codigo: 'CHAMADO_DE_FECHAMENTO',
    });
  });

  it('chamado inexistente: 404', async () => {
    const { service } = montar();

    await expect(service.atender('x', garcom)).rejects.toMatchObject({ status: 404 });
  });
});

describe('chamadosService.painel (UC10)', () => {
  it('reúne chamados abertos por antiguidade, itens prontos e mesas a limpar (ativas)', async () => {
    const { service, pedidos, preparo } = montar({
      statusMesa: StatusMesa.AGUARDANDO_ATENDIMENTO,
      fechamentoAberto: true,
    });
    await service.chamarGarcom('tk-3');
    const pedido = await pedidos.criarPedido('tk-3', {
      itens: [{ produtoId: 'p-1', quantidade: 2, removidos: [], adicionaisIds: [] }],
    });
    const itemId = pedido.itens[0]!.id;
    await preparo.avancarStatus(itemId, StatusItem.EM_PREPARO, { perfil: 'COZINHA' });
    await preparo.avancarStatus(itemId, StatusItem.PRONTO, { perfil: 'COZINHA' });

    const painel = await service.painel();

    expect(painel.chamados.map((c) => c.tipo)).toEqual(['FECHAMENTO', 'CHAMADO']);
    expect(painel.itensProntos).toEqual([
      expect.objectContaining({
        id: itemId,
        mesaNumero: 3,
        nomeProduto: 'Risoto',
        quantidade: 2,
        setorPreparo: SetorPreparo.COZINHA,
      }),
    ]);
    expect(painel.mesasAguardandoLimpeza.map((m) => m.numero)).toEqual([8]);
  });
});

describe('preparoService.confirmarEntrega (UC12, RF19)', () => {
  it('Pronto → Entregue, registra o garçom e some da lista de prontos', async () => {
    const { service, pedidos, preparo, eventos, atendimento } = montar();
    const pedido = await pedidos.criarPedido('tk-3', {
      itens: [{ produtoId: 'p-1', quantidade: 1, removidos: [], adicionaisIds: [] }],
    });
    const itemId = pedido.itens[0]!.id;
    await preparo.avancarStatus(itemId, StatusItem.EM_PREPARO, { perfil: 'COZINHA' });
    await preparo.avancarStatus(itemId, StatusItem.PRONTO, { perfil: 'COZINHA' });

    const entregue = await preparo.confirmarEntrega(itemId, garcom);

    expect(entregue.status).toBe(StatusItem.ENTREGUE);
    expect(eventos.itemStatus.at(-1)?.evento.status).toBe(StatusItem.ENTREGUE);
    expect((await service.painel()).itensProntos).toEqual([]);
    expect([...atendimento.pedidos.values()][0]!.itens[0]!.status).toBe(StatusItem.ENTREGUE);
  });

  it('não entrega item que não está pronto (RN06)', async () => {
    const { pedidos, preparo } = montar();
    const pedido = await pedidos.criarPedido('tk-3', {
      itens: [{ produtoId: 'p-1', quantidade: 1, removidos: [], adicionaisIds: [] }],
    });

    await expect(preparo.confirmarEntrega(pedido.itens[0]!.id, garcom)).rejects.toMatchObject({
      codigo: 'TRANSICAO_INVALIDA',
    });
  });

  it('item inexistente: 404', async () => {
    const { preparo } = montar();

    await expect(preparo.confirmarEntrega('x', garcom)).rejects.toMatchObject({ status: 404 });
  });
});
