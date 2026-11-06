import { Perfil, SetorPreparo, StatusComanda, StatusItem } from '@mesaon/shared';
import { describe, expect, it } from 'vitest';
import { criarNotificadorEspiao } from '../../testes/atendimentoEmMemoria';
import { novoProduto } from '../../testes/cardapioEmMemoria';
import { criarRepositoriosEmMemoria } from '../../testes/fakes';
import { novaMesa } from '../../testes/mesasEmMemoria';
import { criarPedidosService } from './pedidos.service';
import { criarPreparoService } from './preparo.service';

const cozinha = { perfil: Perfil.COZINHA };
const bar = { perfil: Perfil.BAR };

async function montar() {
  const dados = criarRepositoriosEmMemoria({
    mesas: [novaMesa({ numero: 4, token: 'tk-4' }), novaMesa({ numero: 9, token: 'tk-9' })],
    cardapio: {
      categorias: [],
      produtos: [
        novoProduto({ id: 'p-risoto', nome: 'Risoto' }),
        novoProduto({ id: 'p-chope', nome: 'Chope', setorPreparo: SetorPreparo.BAR }),
      ],
    },
    atendimento: {
      comandas: [
        { id: 'c-4', mesaId: 'mesa-4', status: StatusComanda.ABERTA, abertaEm: new Date() },
        { id: 'c-9', mesaId: 'mesa-9', status: StatusComanda.ABERTA, abertaEm: new Date() },
      ],
    },
  });
  const espiao = criarNotificadorEspiao();
  const deps = { ...dados.repositorios, notificador: espiao.notificador };
  const pedidos = criarPedidosService(deps);
  const service = criarPreparoService({ ...deps, limiteAtrasoMinutos: 25 });

  const item = (produtoId: string, quantidade = 1) => ({
    produtoId,
    quantidade,
    removidos: [],
    adicionaisIds: [],
  });
  const p1 = await pedidos.criarPedido('tk-4', { itens: [item('p-risoto', 2), item('p-chope')] });
  const p2 = await pedidos.criarPedido('tk-9', { itens: [item('p-risoto')] });
  espiao.eventos.pedidoCriado.length = 0;

  return {
    service,
    eventos: espiao.eventos,
    risotoMesa4: p1.itens[0]!.id,
    chopeMesa4: p1.itens[1]!.id,
    risotoMesa9: p2.itens[0]!.id,
  };
}

describe('preparoService.listarFila (UC09, RF12, RF13)', () => {
  it('lista só o setor pedido, por ordem de chegada, com mesa e limite de atraso', async () => {
    const { service } = await montar();

    const fila = await service.listarFila(SetorPreparo.COZINHA);

    expect(fila.limiteAtrasoMinutos).toBe(25);
    expect(fila.itens.map((i) => [i.mesaNumero, i.nomeProduto, i.quantidade])).toEqual([
      [4, 'Risoto', 2],
      [9, 'Risoto', 1],
    ]);
  });

  it('itens entregues e cancelados saem da fila', async () => {
    const { service, risotoMesa9 } = await montar();
    await service.cancelarItemDoCliente('tk-9', risotoMesa9);

    const fila = await service.listarFila(SetorPreparo.COZINHA);

    expect(fila.itens).toHaveLength(1);
  });
});

describe('preparoService.avancarStatus (UC09, RF14, RN06)', () => {
  it('Recebido → Em preparo → Pronto, avisando cliente, painel e garçons', async () => {
    const { service, eventos, risotoMesa4 } = await montar();

    const emPreparo = await service.avancarStatus(risotoMesa4, StatusItem.EM_PREPARO, cozinha);
    const pronto = await service.avancarStatus(risotoMesa4, StatusItem.PRONTO, cozinha);

    expect([emPreparo.status, pronto.status]).toEqual([StatusItem.EM_PREPARO, StatusItem.PRONTO]);
    expect(eventos.itemStatus.map((e) => [e.destino, e.evento.status])).toEqual([
      [{ mesaId: 'mesa-4', setor: SetorPreparo.COZINHA }, StatusItem.EM_PREPARO],
      [{ mesaId: 'mesa-4', setor: SetorPreparo.COZINHA }, StatusItem.PRONTO],
    ]);
    expect(eventos.itemPronto).toEqual([
      { itemId: risotoMesa4, mesaNumero: 4, nomeProduto: 'Risoto', quantidade: 2 },
    ]);
  });

  it('não deixa pular etapa (RN06)', async () => {
    const { service, eventos, risotoMesa4 } = await montar();

    await expect(
      service.avancarStatus(risotoMesa4, StatusItem.PRONTO, cozinha),
    ).rejects.toMatchObject({
      status: 409,
      codigo: 'TRANSICAO_INVALIDA',
    });
    expect(eventos.itemStatus).toEqual([]);
  });

  it('item cancelado não entra em preparo (UC09-E1)', async () => {
    const { service, risotoMesa4 } = await montar();
    await service.cancelarItemDoCliente('tk-4', risotoMesa4);

    await expect(
      service.avancarStatus(risotoMesa4, StatusItem.EM_PREPARO, cozinha),
    ).rejects.toMatchObject({
      codigo: 'TRANSICAO_INVALIDA',
    });
  });

  it('outro terminal alterou antes: conflito sem publicar evento (UC09-E1)', async () => {
    const { service, eventos, risotoMesa4 } = await montar();
    // Os dois terminais leem o item em RECEBIDO; o primeiro grava, o segundo perde.
    await Promise.allSettled([
      service.avancarStatus(risotoMesa4, StatusItem.EM_PREPARO, cozinha),
      service.avancarStatus(risotoMesa4, StatusItem.EM_PREPARO, cozinha),
    ]).then((resultados) => {
      expect(resultados.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    });
    expect(eventos.itemStatus).toHaveLength(1);
  });

  it('cada preparador só altera itens do próprio setor', async () => {
    const { service, chopeMesa4, risotoMesa4 } = await montar();

    await expect(
      service.avancarStatus(chopeMesa4, StatusItem.EM_PREPARO, cozinha),
    ).rejects.toMatchObject({
      status: 403,
      message: 'Este item é do setor Bar.',
    });
    await expect(
      service.avancarStatus(risotoMesa4, StatusItem.EM_PREPARO, bar),
    ).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      service.avancarStatus(chopeMesa4, StatusItem.EM_PREPARO, bar),
    ).resolves.toMatchObject({
      status: StatusItem.EM_PREPARO,
    });
  });

  it('item inexistente: ITEM_NAO_ENCONTRADO', async () => {
    const { service } = await montar();

    await expect(service.avancarStatus('x', StatusItem.EM_PREPARO, cozinha)).rejects.toMatchObject({
      status: 404,
      codigo: 'ITEM_NAO_ENCONTRADO',
    });
  });
});

describe('preparoService.cancelarItemDoCliente (UC05, RF08, RN05)', () => {
  it('cancela item Recebido e avisa mesa e setor', async () => {
    const { service, eventos, chopeMesa4 } = await montar();

    await service.cancelarItemDoCliente('tk-4', chopeMesa4);

    expect(eventos.itemStatus).toEqual([
      {
        destino: { mesaId: 'mesa-4', setor: SetorPreparo.BAR },
        evento: expect.objectContaining({ itemId: chopeMesa4, status: StatusItem.CANCELADO }),
      },
    ]);
  });

  it('não cancela item já em preparo (RN05)', async () => {
    const { service, risotoMesa4 } = await montar();
    await service.avancarStatus(risotoMesa4, StatusItem.EM_PREPARO, cozinha);

    await expect(service.cancelarItemDoCliente('tk-4', risotoMesa4)).rejects.toMatchObject({
      status: 409,
      message: 'Não é possível cancelar: o item já está em preparo.',
    });
  });

  it('não acessa item de outra mesa (RNF08)', async () => {
    const { service, risotoMesa9 } = await montar();

    await expect(service.cancelarItemDoCliente('tk-4', risotoMesa9)).rejects.toMatchObject({
      status: 404,
      codigo: 'ITEM_NAO_ENCONTRADO',
    });
  });

  it('token inválido: MESA_NAO_ENCONTRADA', async () => {
    const { service, risotoMesa4 } = await montar();

    await expect(service.cancelarItemDoCliente('x', risotoMesa4)).rejects.toMatchObject({
      codigo: 'MESA_NAO_ENCONTRADA',
    });
  });
});

describe('preparoService.cancelarItemPeloGarcom (UC13-E1, RN05)', () => {
  it('cancela item Recebido de qualquer mesa e avisa mesa e setor', async () => {
    const { service, eventos, risotoMesa9 } = await montar();

    const item = await service.cancelarItemPeloGarcom(risotoMesa9);

    expect(item).toMatchObject({ id: risotoMesa9, status: 'CANCELADO', mesaNumero: 9 });
    expect(eventos.itemStatus).toEqual([
      {
        destino: { mesaId: 'mesa-9', setor: SetorPreparo.COZINHA },
        evento: expect.objectContaining({ status: StatusItem.CANCELADO }),
      },
    ]);
  });

  it('não cancela item já em preparo nem item inexistente', async () => {
    const { service, risotoMesa4 } = await montar();
    await service.avancarStatus(risotoMesa4, StatusItem.EM_PREPARO, cozinha);

    await expect(service.cancelarItemPeloGarcom(risotoMesa4)).rejects.toMatchObject({
      codigo: 'TRANSICAO_INVALIDA',
    });
    await expect(service.cancelarItemPeloGarcom('x')).rejects.toMatchObject({
      codigo: 'ITEM_NAO_ENCONTRADO',
    });
  });
});
