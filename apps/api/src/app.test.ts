import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { criarAppDeTeste } from './testes/fakes';

describe('app', () => {
  it('GET /api/health responde 200 com status ok', async () => {
    const resposta = await request(criarAppDeTeste()).get('/api/health');

    expect(resposta.status).toBe(200);
    expect(resposta.body).toEqual({ status: 'ok' });
  });

  it('responde 404 ROTA_NAO_ENCONTRADA para rota inexistente da API', async () => {
    const resposta = await request(criarAppDeTeste()).get('/api/nada');

    expect(resposta.status).toBe(404);
    expect(resposta.body.erro.codigo).toBe('ROTA_NAO_ENCONTRADA');
  });

  it('responde 400 JSON_INVALIDO para corpo malformado', async () => {
    const resposta = await request(criarAppDeTeste())
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');

    expect(resposta.status).toBe(400);
    expect(resposta.body.erro.codigo).toBe('JSON_INVALIDO');
  });
});
