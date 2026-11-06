import { Perfil, StatusMesa } from '@mesaon/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { novoProduto } from '../../testes/cardapioEmMemoria';
import { bearer, criarAppDeTeste, novoUsuario } from '../../testes/fakes';
import { novaMesa } from '../../testes/mesasEmMemoria';

const garcom = novoUsuario({ perfil: Perfil.GARCOM });
const recepcao = novoUsuario({ perfil: Perfil.RECEPCAO });
const cozinha = novoUsuario({ perfil: Perfil.COZINHA });

function app() {
  return criarAppDeTeste({
    usuarios: [garcom, recepcao, cozinha],
    mesas: [
      novaMesa({ numero: 1, token: 'tk-1', capacidade: 2 }),
      novaMesa({ numero: 2, token: 'tk-2', capacidade: 6, status: StatusMesa.OCUPADA }),
      novaMesa({ numero: 3, token: 'tk-3', capacidade: 4, ativa: false }),
    ],
    cardapio: { categorias: [], produtos: [novoProduto({ id: 'p-1', nome: 'Risoto' })] },
  });
}

describe('chamado de ponta a ponta (UC06 → UC11)', () => {
  it('cliente chama (201), chama de novo (200), garçom vê no painel e atende', async () => {
    const servidor = app();
    const auth = await bearer(garcom);
    await request(servidor).post('/api/mesas/tk-1/acesso');

    const chamado = await request(servidor).post('/api/mesas/tk-1/chamados');
    expect(chamado.status).toBe(201);
    expect((await request(servidor).post('/api/mesas/tk-1/chamados')).status).toBe(200);

    const painel = await request(servidor).get('/api/garcom/painel').set('Authorization', auth);
    expect(painel.body.chamados).toEqual([
      expect.objectContaining({ id: chamado.body.id, mesaNumero: 1 }),
    ]);

    const atendido = await request(servidor)
      .patch(`/api/chamados/${chamado.body.id}/atender`)
      .set('Authorization', auth);
    expect(atendido.status).toBe(200);
    expect(atendido.body.status).toBe('ATENDIDO');
  });

  it('só GARCOM vê o painel, atende e entrega', async () => {
    const servidor = app();
    const auth = await bearer(cozinha);

    expect(
      (await request(servidor).get('/api/garcom/painel').set('Authorization', auth)).status,
    ).toBe(403);
    expect(
      (await request(servidor).patch('/api/chamados/x/atender').set('Authorization', auth)).status,
    ).toBe(403);
    expect(
      (await request(servidor).patch('/api/itens/x/entregar').set('Authorization', auth)).status,
    ).toBe(403);
  });
});

describe('GET /api/mesas (UC15, RF22, RF23)', () => {
  it('lista mesas ativas sem expor o token e filtra por status e capacidade', async () => {
    const servidor = app();
    const auth = await bearer(recepcao);

    const todas = await request(servidor).get('/api/mesas').set('Authorization', auth);
    expect(todas.body).toEqual([
      { id: 'mesa-1', numero: 1, capacidade: 2, status: 'LIVRE' },
      { id: 'mesa-2', numero: 2, capacidade: 6, status: 'OCUPADA' },
    ]);

    const filtradas = await request(servidor)
      .get('/api/mesas?status=OCUPADA&capacidadeMin=4')
      .set('Authorization', auth);
    expect(filtradas.body.map((m: { numero: number }) => m.numero)).toEqual([2]);
  });

  it('valida os filtros e exige perfil', async () => {
    const servidor = app();

    const invalido = await request(servidor)
      .get('/api/mesas?status=XYZ')
      .set('Authorization', await bearer(garcom));
    expect(invalido.status).toBe(400);
    const semPerfil = await request(servidor)
      .get('/api/mesas')
      .set('Authorization', await bearer(cozinha));
    expect(semPerfil.status).toBe(403);
  });
});
