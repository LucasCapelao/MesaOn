import { Perfil, StatusMesa } from '@mesaon/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { criarNotificadorEspiao } from '../../testes/atendimentoEmMemoria';
import { novoProduto } from '../../testes/cardapioEmMemoria';
import { bearer, criarAppDeTeste, novoUsuario } from '../../testes/fakes';
import { novaMesa } from '../../testes/mesasEmMemoria';

const garcom = novoUsuario({ perfil: Perfil.GARCOM });
const cozinha = novoUsuario({ perfil: Perfil.COZINHA });

function app() {
  const espiao = criarNotificadorEspiao();
  const servidor = criarAppDeTeste(
    {
      usuarios: [garcom, cozinha],
      mesas: [novaMesa({ numero: 1, token: 'tk-1' }), novaMesa({ numero: 2, token: 'tk-2' })],
      cardapio: {
        categorias: [],
        produtos: [novoProduto({ id: 'p-1', nome: 'Risoto', precoCentavos: 4000 })],
      },
    },
    espiao.notificador,
  );
  return { servidor, eventos: espiao.eventos };
}

describe('conta de ponta a ponta (UC07 → UC08 → UC13 → UC14)', () => {
  it('cliente pede a conta, garçom lê o QR Code, resolve pendências, encerra e libera a mesa', async () => {
    const { servidor, eventos } = app();
    const authGarcom = await bearer(garcom);
    const authCozinha = await bearer(cozinha);
    await request(servidor).post('/api/mesas/tk-1/acesso');
    const pedido = await request(servidor)
      .post('/api/mesas/tk-1/pedidos')
      .send({
        itens: [
          { produtoId: 'p-1', quantidade: 2 },
          { produtoId: 'p-1', quantidade: 1 },
        ],
      });
    const [primeiro, segundo] = pedido.body.itens as { id: string }[];

    // UC07
    const conta = await request(servidor).get('/api/mesas/tk-1/conta');
    expect(conta.status).toBe(200);
    expect(conta.body).toMatchObject({
      subtotalCentavos: 12000,
      taxaServicoCentavos: 1200,
      totalCentavos: 13200,
      itensPendentes: 2,
    });

    // UC08
    const fechamento = await request(servidor).post('/api/mesas/tk-1/fechamento');
    expect(fechamento.status).toBe(200);
    expect(fechamento.body.statusComanda).toBe('FECHAMENTO_SOLICITADO');
    const novoPedido = await request(servidor)
      .post('/api/mesas/tk-1/pedidos')
      .send({ itens: [{ produtoId: 'p-1', quantidade: 1 }] });
    expect(novoPedido.body.erro.codigo).toBe('PEDIDO_NAO_PERMITIDO'); // RN04

    const painel = await request(servidor)
      .get('/api/garcom/painel')
      .set('Authorization', authGarcom);
    expect(painel.body.chamados).toEqual([
      expect.objectContaining({
        tipo: 'FECHAMENTO',
        mesaNumero: 1,
        comandaId: conta.body.comandaId,
      }),
    ]);

    // UC13: resumo pelo QR Code e tentativa com itens pendentes
    const resumo = await request(servidor)
      .get('/api/garcom/mesas/tk-1/conta')
      .set('Authorization', authGarcom);
    expect(resumo.body).toMatchObject({ mesaNumero: 1, totalCentavos: 13200 });
    const pendente = await request(servidor)
      .post('/api/comandas/encerrar')
      .set('Authorization', authGarcom)
      .send({ tokenMesa: 'tk-1', formaPagamento: 'PIX' });
    expect(pendente.status).toBe(422);
    expect(pendente.body.erro).toMatchObject({
      codigo: 'ITENS_PENDENTES',
      campos: { [`itens.${primeiro!.id}`]: '2× Risoto: Recebido' },
    });

    // UC13-E1: entrega um, cancela o outro
    for (const status of ['EM_PREPARO', 'PRONTO']) {
      await request(servidor)
        .patch(`/api/itens/${primeiro!.id}/status`)
        .set('Authorization', authCozinha)
        .send({ status });
    }
    await request(servidor)
      .patch(`/api/itens/${primeiro!.id}/entregar`)
      .set('Authorization', authGarcom);
    const cancelado = await request(servidor)
      .patch(`/api/itens/${segundo!.id}/cancelar`)
      .set('Authorization', authGarcom);
    expect(cancelado.body.status).toBe('CANCELADO');

    const encerrada = await request(servidor)
      .post('/api/comandas/encerrar')
      .set('Authorization', authGarcom)
      .send({ tokenMesa: 'tk-1', formaPagamento: 'CARTAO_DEBITO' });
    expect(encerrada.status).toBe(200);
    expect(encerrada.body).toMatchObject({
      mesaNumero: 1,
      formaPagamento: 'CARTAO_DEBITO',
      totalCentavos: 8800,
    });
    expect(eventos.comandaEncerrada).toHaveLength(1);

    // RN03 e RN10
    expect((await request(servidor).post('/api/mesas/tk-1/acesso')).body.erro.codigo).toBe(
      'MESA_EM_LIMPEZA',
    );
    expect((await request(servidor).get('/api/mesas/tk-1/conta')).status).toBe(404);
    const limpeza = await request(servidor)
      .get('/api/garcom/painel')
      .set('Authorization', authGarcom);
    expect(limpeza.body).toMatchObject({
      chamados: [],
      mesasAguardandoLimpeza: [expect.objectContaining({ numero: 1 })],
    });

    // UC14
    const liberada = await request(servidor)
      .patch('/api/mesas/mesa-1/liberar')
      .set('Authorization', authGarcom);
    expect(liberada.body).toMatchObject({ numero: 1, status: StatusMesa.LIVRE });
    expect((await request(servidor).post('/api/mesas/tk-1/acesso')).status).toBe(200);
  });

  it('encerra pela comanda do chamado (UC13-A1)', async () => {
    const { servidor } = app();
    const auth = await bearer(garcom);
    const acesso = await request(servidor).post('/api/mesas/tk-2/acesso');
    const comandaId = acesso.body.comanda.id as string;

    const resumo = await request(servidor)
      .get(`/api/garcom/comandas/${comandaId}/conta`)
      .set('Authorization', auth);
    expect(resumo.body).toMatchObject({ mesaNumero: 2, totalCentavos: 0 });

    const encerrada = await request(servidor)
      .post('/api/comandas/encerrar')
      .set('Authorization', auth)
      .send({ comandaId, formaPagamento: 'DINHEIRO' });
    expect(encerrada.status).toBe(200);
  });

  it('valida o corpo do encerramento', async () => {
    const { servidor } = app();
    const auth = await bearer(garcom);
    const enviar = (corpo: object) =>
      request(servidor).post('/api/comandas/encerrar').set('Authorization', auth).send(corpo);

    const semMesa = await enviar({ formaPagamento: 'PIX' });
    expect(semMesa.status).toBe(400);
    expect(semMesa.body.erro.campos).toEqual({
      tokenMesa: 'Informe a mesa (tokenMesa) ou a comanda (comandaId).',
    });
    expect(
      (await enviar({ tokenMesa: 'tk-1', comandaId: 'c', formaPagamento: 'PIX' })).status,
    ).toBe(400);
    const semForma = await enviar({ tokenMesa: 'tk-1', formaPagamento: 'CHEQUE' });
    expect(semForma.body.erro.campos).toEqual({ formaPagamento: 'Informe a forma de pagamento.' });
  });

  it('pedir a conta sem itens → 422 CONTA_VAZIA; mesa sem conta → 404', async () => {
    const { servidor } = app();
    await request(servidor).post('/api/mesas/tk-1/acesso');

    const vazia = await request(servidor).post('/api/mesas/tk-1/fechamento');
    expect(vazia.status).toBe(422);
    expect(vazia.body.erro.codigo).toBe('CONTA_VAZIA');
    expect((await request(servidor).get('/api/mesas/tk-2/conta')).body.erro.codigo).toBe(
      'CONTA_NAO_ENCONTRADA',
    );
  });

  it('só GARCOM vê a conta da mesa, encerra, cancela item e libera mesa', async () => {
    const { servidor } = app();
    const auth = await bearer(cozinha);
    const rotas = [
      request(servidor).get('/api/garcom/mesas/tk-1/conta'),
      request(servidor).get('/api/garcom/comandas/c/conta'),
      request(servidor).post('/api/comandas/encerrar').send({}),
      request(servidor).patch('/api/mesas/mesa-1/liberar'),
      request(servidor).patch('/api/itens/x/cancelar'),
    ];
    for (const rota of rotas) expect((await rota.set('Authorization', auth)).status).toBe(403);
    expect((await request(servidor).patch('/api/mesas/mesa-1/liberar')).status).toBe(401);
  });
});
