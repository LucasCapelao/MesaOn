import { Perfil } from '@mesaon/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { bearer, criarAppDeTeste, novoUsuario } from '../../testes/fakes';
import { novaMesa } from '../../testes/mesasEmMemoria';
import { dataNoFuso } from './fuso';

const recepcao = novoUsuario({ perfil: Perfil.RECEPCAO });
const admin = novoUsuario({ perfil: Perfil.ADMIN });
const garcom = novoUsuario({ perfil: Perfil.GARCOM });

const app = () =>
  criarAppDeTeste({
    usuarios: [recepcao, admin, garcom],
    mesas: [novaMesa({ numero: 1, token: 'tk-1', capacidade: 4 })],
  });

// Daqui a 3 h, para cair no futuro qualquer que seja a hora do teste.
const emTresHoras = () => new Date(Date.now() + 3 * 60 * 60_000);

describe('/api/reservas (UC16, RF24, RF25)', () => {
  it('recepção cria (201), lista no dia e cancela', async () => {
    const servidor = app();
    const auth = await bearer(recepcao);
    const dataHora = emTresHoras();

    const criada = await request(servidor).post('/api/reservas').set('Authorization', auth).send({
      mesaId: 'mesa-1',
      nomeCliente: 'Ana Souza',
      telefone: '(11) 98765-4321',
      dataHora: dataHora.toISOString(),
      pessoas: 3,
    });
    expect(criada.status).toBe(201);
    expect(criada.body).toMatchObject({ mesaNumero: 1, telefone: '11987654321', status: 'ATIVA' });

    const lista = await request(servidor)
      .get(`/api/reservas?data=${dataNoFuso(dataHora, 'America/Sao_Paulo')}`)
      .set('Authorization', auth);
    expect(lista.body.map((r: { id: string }) => r.id)).toEqual([criada.body.id]);

    const cancelada = await request(servidor)
      .patch(`/api/reservas/${criada.body.id}/cancelar`)
      .set('Authorization', auth);
    expect(cancelada.body.status).toBe('CANCELADA');
    expect(
      (
        await request(servidor)
          .patch(`/api/reservas/${criada.body.id}/cancelar`)
          .set('Authorization', auth)
      ).status,
    ).toBe(409);
  });

  it('valida o corpo e a data do filtro', async () => {
    const servidor = app();
    const auth = await bearer(recepcao);

    const invalida = await request(servidor)
      .post('/api/reservas')
      .set('Authorization', auth)
      .send({ mesaId: 'mesa-1', nomeCliente: 'A', telefone: '123', pessoas: 0 });
    expect(invalida.status).toBe(400);
    expect(Object.keys(invalida.body.erro.campos).sort()).toEqual([
      'dataHora',
      'nomeCliente',
      'pessoas',
      'telefone',
    ]);
    const filtro = await request(servidor)
      .get('/api/reservas?data=06/11/2026')
      .set('Authorization', auth);
    expect(filtro.status).toBe(400);
  });

  it('admin só consulta; garçom não vê nome nem telefone (RNF11)', async () => {
    const servidor = app();
    const authAdmin = await bearer(admin);
    const authGarcom = await bearer(garcom);

    expect(
      (await request(servidor).get('/api/reservas').set('Authorization', authAdmin)).status,
    ).toBe(200);
    expect(
      (await request(servidor).post('/api/reservas').set('Authorization', authAdmin).send({}))
        .status,
    ).toBe(403);
    expect(
      (await request(servidor).patch('/api/reservas/x/cancelar').set('Authorization', authAdmin))
        .status,
    ).toBe(403);
    expect(
      (await request(servidor).get('/api/reservas').set('Authorization', authGarcom)).status,
    ).toBe(403);
    expect((await request(servidor).get('/api/reservas')).status).toBe(401);
  });
});
