import { Perfil } from '@mesaon/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { URL_WEB_TESTE, bearer, criarAppDeTeste, novoUsuario } from '../../testes/fakes';
import { novaMesa } from '../../testes/mesasEmMemoria';

const admin = novoUsuario({ perfil: Perfil.ADMIN });
const garcom = novoUsuario({ perfil: Perfil.GARCOM });

function app() {
  return criarAppDeTeste({
    usuarios: [admin, garcom],
    mesas: [novaMesa({ numero: 1, token: 'token-1' })],
  });
}

describe('/api/admin/mesas (UC18)', () => {
  it('exige perfil ADMIN', async () => {
    const resposta = await request(app())
      .get('/api/admin/mesas')
      .set('Authorization', await bearer(garcom));

    expect(resposta.status).toBe(403);
  });

  it('cria, edita, regenera o QR Code e desativa', async () => {
    const servidor = app();
    const auth = await bearer(admin);

    const criada = await request(servidor)
      .post('/api/admin/mesas')
      .set('Authorization', auth)
      .send({ numero: 11, capacidade: 4 });
    expect(criada.status).toBe(201);
    expect(criada.body.urlAcesso).toBe(`${URL_WEB_TESTE}/mesa/${criada.body.token}`);

    const editada = await request(servidor)
      .patch(`/api/admin/mesas/${criada.body.id}`)
      .set('Authorization', auth)
      .send({ capacidade: 6 });
    expect(editada.body.capacidade).toBe(6);

    const regenerada = await request(servidor)
      .post(`/api/admin/mesas/${criada.body.id}/qrcode/regenerar`)
      .set('Authorization', auth);
    expect(regenerada.status).toBe(200);
    expect(regenerada.body.token).not.toBe(criada.body.token);

    const desativada = await request(servidor)
      .delete(`/api/admin/mesas/${criada.body.id}`)
      .set('Authorization', auth);
    expect(desativada.status).toBe(204);
  });

  it('serve o QR Code em PNG por padrão e em SVG', async () => {
    const servidor = app();
    const auth = await bearer(admin);

    const png = await request(servidor)
      .get('/api/admin/mesas/mesa-1/qrcode')
      .set('Authorization', auth);
    expect(png.status).toBe(200);
    expect(png.headers['content-type']).toBe('image/png');
    expect(png.headers['content-disposition']).toContain('mesa-01.png');

    const svg = await request(servidor)
      .get('/api/admin/mesas/mesa-1/qrcode?formato=svg')
      .set('Authorization', auth);
    expect(svg.headers['content-type']).toContain('image/svg+xml');
    expect(Buffer.from(svg.body).toString()).toContain('<svg');
  });

  it('recusa formato desconhecido', async () => {
    const resposta = await request(app())
      .get('/api/admin/mesas/mesa-1/qrcode?formato=gif')
      .set('Authorization', await bearer(admin));

    expect(resposta.status).toBe(400);
  });

  it('valida número e capacidade', async () => {
    const resposta = await request(app())
      .post('/api/admin/mesas')
      .set('Authorization', await bearer(admin))
      .send({ numero: 0, capacidade: 100 });

    expect(resposta.status).toBe(400);
    expect(Object.keys(resposta.body.erro.campos)).toEqual(['numero', 'capacidade']);
  });
});
