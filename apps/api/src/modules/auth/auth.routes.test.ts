import { Perfil } from '@mesaon/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { SENHA_TESTE, bearer, criarAppDeTeste, novoUsuario } from '../../testes/fakes';

const cozinha = novoUsuario({ email: 'cozinha@mesaon.local', perfil: Perfil.COZINHA });

describe('POST /api/auth/login', () => {
  it('normaliza o e-mail e devolve token e usuário', async () => {
    const resposta = await request(criarAppDeTeste([cozinha]))
      .post('/api/auth/login')
      .send({ email: '  Cozinha@MesaOn.local ', senha: SENHA_TESTE });

    expect(resposta.status).toBe(200);
    expect(resposta.body.token).toEqual(expect.any(String));
    expect(resposta.body.usuario).toMatchObject({ id: cozinha.id, perfil: 'COZINHA' });
  });

  it('responde 401 CREDENCIAIS_INVALIDAS com senha errada', async () => {
    const resposta = await request(criarAppDeTeste([cozinha]))
      .post('/api/auth/login')
      .send({ email: 'cozinha@mesaon.local', senha: 'errada' });

    expect(resposta.status).toBe(401);
    expect(resposta.body).toEqual({
      erro: { codigo: 'CREDENCIAIS_INVALIDAS', mensagem: 'E-mail ou senha inválidos.' },
    });
  });

  it('responde 400 DADOS_INVALIDOS com a mensagem de cada campo', async () => {
    const resposta = await request(criarAppDeTeste()).post('/api/auth/login').send({ email: 'x' });

    expect(resposta.status).toBe(400);
    expect(resposta.body.erro).toMatchObject({
      codigo: 'DADOS_INVALIDOS',
      campos: { email: 'Informe um e-mail válido.', senha: 'Informe a senha.' },
    });
  });
});

describe('GET /api/auth/me', () => {
  it('devolve o usuário logado', async () => {
    const resposta = await request(criarAppDeTeste([cozinha]))
      .get('/api/auth/me')
      .set('Authorization', await bearer(cozinha));

    expect(resposta.status).toBe(200);
    expect(resposta.body).toMatchObject({ id: cozinha.id, email: 'cozinha@mesaon.local' });
  });

  it.each([
    ['sem header', undefined],
    ['com esquema errado', 'Basic abc'],
    ['com token inválido', 'Bearer abc'],
  ])('responde 401 NAO_AUTENTICADO %s', async (_caso, header) => {
    const req = request(criarAppDeTeste([cozinha])).get('/api/auth/me');
    const resposta = await (header ? req.set('Authorization', header) : req);

    expect(resposta.status).toBe(401);
    expect(resposta.body.erro.codigo).toBe('NAO_AUTENTICADO');
  });
});
