import { Perfil } from '@mesaon/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { novoProduto } from '../../testes/cardapioEmMemoria';
import { bearer, criarAppDeTeste, novoUsuario } from '../../testes/fakes';
import { novaMesa } from '../../testes/mesasEmMemoria';

const cozinha = novoUsuario({ perfil: Perfil.COZINHA });
const admin = novoUsuario({ perfil: Perfil.ADMIN });
const garcom = novoUsuario({ perfil: Perfil.GARCOM });

async function preparar() {
  const app = criarAppDeTeste({
    usuarios: [cozinha, admin, garcom],
    mesas: [novaMesa({ numero: 2, token: 'tk-2' })],
    cardapio: { categorias: [], produtos: [novoProduto({ id: 'p-1', nome: 'Risoto' })] },
  });
  await request(app).post('/api/mesas/tk-2/acesso');
  const pedido = await request(app)
    .post('/api/mesas/tk-2/pedidos')
    .send({ itens: [{ produtoId: 'p-1', quantidade: 1 }] });
  return { app, itemId: pedido.body.itens[0].id as string };
}

describe('GET /api/preparo/itens', () => {
  it('COZINHA e ADMIN veem a fila; GARCOM não', async () => {
    const { app } = await preparar();

    const fila = await request(app)
      .get('/api/preparo/itens?setor=COZINHA')
      .set('Authorization', await bearer(cozinha));
    expect(fila.status).toBe(200);
    expect(fila.body).toMatchObject({
      limiteAtrasoMinutos: 20,
      itens: [{ nomeProduto: 'Risoto', mesaNumero: 2 }],
    });

    const deAdmin = await request(app)
      .get('/api/preparo/itens?setor=BAR')
      .set('Authorization', await bearer(admin));
    expect(deAdmin.body.itens).toEqual([]);

    const deGarcom = await request(app)
      .get('/api/preparo/itens?setor=COZINHA')
      .set('Authorization', await bearer(garcom));
    expect(deGarcom.status).toBe(403);
  });

  it('exige o setor', async () => {
    const { app } = await preparar();

    const resposta = await request(app)
      .get('/api/preparo/itens')
      .set('Authorization', await bearer(cozinha));

    expect(resposta.status).toBe(400);
  });
});

describe('PATCH /api/itens/:id/status', () => {
  it('avança o status e recusa pular etapa', async () => {
    const { app, itemId } = await preparar();
    const auth = await bearer(cozinha);

    const pulo = await request(app)
      .patch(`/api/itens/${itemId}/status`)
      .set('Authorization', auth)
      .send({ status: 'PRONTO' });
    expect(pulo.status).toBe(409);
    expect(pulo.body.erro.codigo).toBe('TRANSICAO_INVALIDA');

    const ok = await request(app)
      .patch(`/api/itens/${itemId}/status`)
      .set('Authorization', auth)
      .send({ status: 'EM_PREPARO' });
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe('EM_PREPARO');
  });

  it('não aceita ENTREGUE (é do garçom) nem perfil ADMIN', async () => {
    const { app, itemId } = await preparar();

    const entregue = await request(app)
      .patch(`/api/itens/${itemId}/status`)
      .set('Authorization', await bearer(cozinha))
      .send({ status: 'ENTREGUE' });
    expect(entregue.status).toBe(400);

    const deAdmin = await request(app)
      .patch(`/api/itens/${itemId}/status`)
      .set('Authorization', await bearer(admin))
      .send({ status: 'EM_PREPARO' });
    expect(deAdmin.status).toBe(403);
  });
});

describe('DELETE /api/mesas/:token/itens/:itemId', () => {
  it('cliente cancela item Recebido com 204 e o item aparece cancelado', async () => {
    const { app, itemId } = await preparar();

    const resposta = await request(app).delete(`/api/mesas/tk-2/itens/${itemId}`);
    expect(resposta.status).toBe(204);

    const pedidos = await request(app).get('/api/mesas/tk-2/pedidos');
    expect(pedidos.body[0].itens[0].status).toBe('CANCELADO');
  });
});
