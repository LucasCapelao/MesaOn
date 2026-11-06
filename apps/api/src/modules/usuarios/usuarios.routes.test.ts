import { Perfil } from '@mesaon/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { bearer, criarAppDeTeste, novoUsuario } from '../../testes/fakes';

const admin = novoUsuario({ nome: 'Ana', email: 'ana@mesaon.local', perfil: Perfil.ADMIN });
const garcom = novoUsuario({
  nome: 'Gabriel',
  email: 'gabriel@mesaon.local',
  perfil: Perfil.GARCOM,
});

describe('/api/admin/usuarios (exigirPerfil ADMIN)', () => {
  it('responde 401 sem token', async () => {
    const resposta = await request(criarAppDeTeste([admin])).get('/api/admin/usuarios');

    expect(resposta.status).toBe(401);
  });

  it('responde 403 SEM_PERMISSAO para outro perfil', async () => {
    const resposta = await request(criarAppDeTeste([admin, garcom]))
      .get('/api/admin/usuarios')
      .set('Authorization', await bearer(garcom));

    expect(resposta.status).toBe(403);
    expect(resposta.body.erro.codigo).toBe('SEM_PERMISSAO');
  });

  it('percorre o CRUD como ADMIN', async () => {
    const app = criarAppDeTeste([admin, garcom]);
    const auth = await bearer(admin);

    const lista = await request(app).get('/api/admin/usuarios').set('Authorization', auth);
    expect(lista.status).toBe(200);
    expect(lista.body).toHaveLength(2);

    const criado = await request(app)
      .post('/api/admin/usuarios')
      .set('Authorization', auth)
      .send({ nome: 'Rita', email: 'RITA@mesaon.local', senha: '123456', perfil: 'RECEPCAO' });
    expect(criado.status).toBe(201);
    expect(criado.body).toMatchObject({
      email: 'rita@mesaon.local',
      perfil: 'RECEPCAO',
      ativo: true,
    });

    const atualizado = await request(app)
      .patch(`/api/admin/usuarios/${criado.body.id}`)
      .set('Authorization', auth)
      .send({ perfil: 'GARCOM' });
    expect(atualizado.status).toBe(200);
    expect(atualizado.body.perfil).toBe('GARCOM');

    const removido = await request(app)
      .delete(`/api/admin/usuarios/${criado.body.id}`)
      .set('Authorization', auth);
    expect(removido.status).toBe(204);

    const buscado = await request(app)
      .get(`/api/admin/usuarios/${criado.body.id}`)
      .set('Authorization', auth);
    expect(buscado.body.ativo).toBe(false);
  });

  it('valida a entrada com os schemas compartilhados', async () => {
    const resposta = await request(criarAppDeTeste([admin]))
      .post('/api/admin/usuarios')
      .set('Authorization', await bearer(admin))
      .send({ nome: 'R', email: 'rita@mesaon.local', senha: '123', perfil: 'CHEF' });

    expect(resposta.status).toBe(400);
    expect(Object.keys(resposta.body.erro.campos)).toEqual(['nome', 'senha', 'perfil']);
  });

  it('responde 409 EMAIL_EM_USO', async () => {
    const resposta = await request(criarAppDeTeste([admin, garcom]))
      .post('/api/admin/usuarios')
      .set('Authorization', await bearer(admin))
      .send({ nome: 'Outro', email: 'gabriel@mesaon.local', senha: '123456', perfil: 'BAR' });

    expect(resposta.status).toBe(409);
    expect(resposta.body.erro.codigo).toBe('EMAIL_EM_USO');
  });
});
