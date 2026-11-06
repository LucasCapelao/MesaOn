import { SetorPreparo, StatusComanda, StatusItem } from '@mesaon/shared';
import { describe, expect, it } from 'vitest';
import { criarNotificadorEspiao } from '../../testes/atendimentoEmMemoria';
import { novoProduto } from '../../testes/cardapioEmMemoria';
import { criarRepositoriosEmMemoria } from '../../testes/fakes';
import { novaMesa } from '../../testes/mesasEmMemoria';
import { criarPedidosService } from './pedidos.service';

const hamburguer = novoProduto({
  id: 'p-hamb',
  nome: 'Hambúrguer',
  precoCentavos: 4290,
  ingredientes: [
    { id: 'i-picles', nome: 'Picles', removivel: true },
    { id: 'i-pao', nome: 'Pão', removivel: false },
  ],
  adicionais: [
    { id: 'a-bacon', nome: 'Bacon', precoCentavos: 700 },
    { id: 'a-ovo', nome: 'Ovo', precoCentavos: 400 },
  ],
});
const caipirinha = novoProduto({
  id: 'p-caipi',
  nome: 'Caipirinha',
  precoCentavos: 2290,
  setorPreparo: SetorPreparo.BAR,
});
const pudim = novoProduto({ id: 'p-pudim', nome: 'Pudim', precoCentavos: 1690, disponivel: false });

function montar(statusComanda: StatusComanda | null = StatusComanda.ABERTA) {
  const mesa = novaMesa({ numero: 7, token: 'tk' });
  const comandas = statusComanda
    ? [{ id: 'cmd-1', mesaId: mesa.id, status: statusComanda, abertaEm: new Date() }]
    : [];
  const dados = criarRepositoriosEmMemoria({
    mesas: [mesa],
    cardapio: { categorias: [], produtos: [hamburguer, caipirinha, pudim] },
    atendimento: { comandas },
  });
  const espiao = criarNotificadorEspiao();
  const service = criarPedidosService({ ...dados.repositorios, notificador: espiao.notificador });
  return { service, eventos: espiao.eventos, ...dados };
}

const item = (produtoId: string, extra: Record<string, unknown> = {}) => ({
  produtoId,
  quantidade: 1,
  removidos: [],
  adicionaisIds: [],
  ...extra,
});

describe('pedidosService.criarPedido (UC04)', () => {
  it('registra os itens em RECEBIDO com nome, setor e preço congelados', async () => {
    const { service } = montar();

    const pedido = await service.criarPedido('tk', {
      itens: [item('p-hamb', { quantidade: 2 }), item('p-caipi', { observacao: 'pouco gelo' })],
    });

    expect(pedido.itens).toEqual([
      expect.objectContaining({
        nomeProduto: 'Hambúrguer',
        setorPreparo: SetorPreparo.COZINHA,
        quantidade: 2,
        precoUnitCentavos: 4290,
        status: StatusItem.RECEBIDO,
        observacao: null,
      }),
      expect.objectContaining({
        nomeProduto: 'Caipirinha',
        setorPreparo: SetorPreparo.BAR,
        observacao: 'pouco gelo',
      }),
    ]);
  });

  it('calcula o preço com adicionais e guarda a personalização (UC03, RF03)', async () => {
    const { service } = montar();

    const pedido = await service.criarPedido('tk', {
      itens: [
        item('p-hamb', { removidos: ['Picles'], adicionaisIds: ['a-bacon', 'a-ovo', 'a-bacon'] }),
      ],
    });

    expect(pedido.itens[0]).toMatchObject({
      precoUnitCentavos: 4290 + 700 + 400,
      removidos: ['Picles'],
      adicionais: [
        { nome: 'Bacon', precoCentavos: 700 },
        { nome: 'Ovo', precoCentavos: 400 },
      ],
    });
  });

  it('o preço fica congelado mesmo se o cardápio mudar depois (RNF10)', async () => {
    const { service, cardapio } = montar();
    await service.criarPedido('tk', { itens: [item('p-hamb')] });

    cardapio.produtos.get('p-hamb')!.precoCentavos = 9999;

    const [pedido] = await service.listarPedidos('tk');
    expect(pedido?.itens[0]?.precoUnitCentavos).toBe(4290);
  });

  it('avisa cada setor só com os seus itens, depois de registrar (RN07)', async () => {
    const { service, eventos } = montar();

    const pedido = await service.criarPedido('tk', { itens: [item('p-hamb'), item('p-caipi')] });

    expect(eventos.pedidoCriado.map((e) => e.setor)).toEqual([
      SetorPreparo.COZINHA,
      SetorPreparo.BAR,
    ]);
    const cozinha = eventos.pedidoCriado[0]!.evento;
    expect(cozinha).toMatchObject({ pedidoId: pedido.id, mesaNumero: 7 });
    expect(cozinha.itens.map((i) => i.nomeProduto)).toEqual(['Hambúrguer']);
  });

  it('recusa pedido com a conta em fechamento (E1, RN04)', async () => {
    const { service, eventos } = montar(StatusComanda.FECHAMENTO_SOLICITADO);

    await expect(service.criarPedido('tk', { itens: [item('p-hamb')] })).rejects.toMatchObject({
      status: 409,
      codigo: 'PEDIDO_NAO_PERMITIDO',
    });
    expect(eventos.pedidoCriado).toEqual([]);
  });

  it('recusa pedido sem comanda aberta', async () => {
    const { service } = montar(null);

    await expect(service.criarPedido('tk', { itens: [item('p-hamb')] })).rejects.toMatchObject({
      codigo: 'PEDIDO_NAO_PERMITIDO',
    });
  });

  it('recusa se a comanda entrou em fechamento durante o envio', async () => {
    const { service, atendimento } = montar();
    const registrar = atendimento.pedidoRepository.registrar;
    atendimento.pedidoRepository.registrar = async (comandaId, itens) => {
      atendimento.comandas.get(comandaId)!.status = StatusComanda.FECHAMENTO_SOLICITADO;
      return registrar(comandaId, itens);
    };

    await expect(service.criarPedido('tk', { itens: [item('p-hamb')] })).rejects.toMatchObject({
      codigo: 'PEDIDO_NAO_PERMITIDO',
    });
  });

  it('aponta todos os itens indisponíveis pela posição no carrinho (E2)', async () => {
    const { service, atendimento } = montar();

    const erro = await service
      .criarPedido('tk', { itens: [item('p-hamb'), item('p-pudim'), item('p-removido')] })
      .catch((e: unknown) => e);

    expect(erro).toMatchObject({
      status: 422,
      codigo: 'ITEM_INDISPONIVEL',
      campos: {
        'itens.1.produtoId': 'Pudim está indisponível no momento.',
        'itens.2.produtoId': 'Este item não está mais no cardápio.',
      },
    });
    expect(atendimento.pedidos.size).toBe(0);
  });

  it.each([
    ['ingrediente que não existe', { removidos: ['Cebola'] }],
    ['ingrediente não removível', { removidos: ['Pão'] }],
    ['adicional de outro produto', { adicionaisIds: ['a-outro'] }],
  ])('recusa %s com PERSONALIZACAO_INVALIDA', async (_caso, extra) => {
    const { service } = montar();

    await expect(
      service.criarPedido('tk', { itens: [item('p-hamb', extra)] }),
    ).rejects.toMatchObject({
      status: 422,
      codigo: 'PERSONALIZACAO_INVALIDA',
    });
  });

  it('token inválido: MESA_NAO_ENCONTRADA', async () => {
    const { service } = montar();

    await expect(service.criarPedido('x', { itens: [item('p-hamb')] })).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('pedidosService.listarPedidos (UC05)', () => {
  it('lista os pedidos da comanda em ordem', async () => {
    const { service } = montar();
    await service.criarPedido('tk', { itens: [item('p-hamb')] });
    await service.criarPedido('tk', { itens: [item('p-caipi')] });

    const pedidos = await service.listarPedidos('tk');

    expect(pedidos.map((p) => p.itens[0]?.nomeProduto)).toEqual(['Hambúrguer', 'Caipirinha']);
  });

  it('sem comanda aberta, a lista é vazia', async () => {
    const { service } = montar(null);

    expect(await service.listarPedidos('tk')).toEqual([]);
  });
});
