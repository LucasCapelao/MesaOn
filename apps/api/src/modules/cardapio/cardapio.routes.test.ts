import { Perfil } from '@mesaon/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { bearer, criarAppDeTeste, novoUsuario } from '../../testes/fakes';
import { novoProduto } from '../../testes/cardapioEmMemoria';
import { novaMesa } from '../../testes/mesasEmMemoria';

const admin = novoUsuario({ perfil: Perfil.ADMIN });
const cozinha = novoUsuario({ perfil: Perfil.COZINHA });

function app() {
  return criarAppDeTeste({
    usuarios: [admin, cozinha],
    mesas: [novaMesa({ numero: 5, token: 'token-5' })],
    cardapio: {
      categorias: [{ id: 'cat-1', nome: 'Pratos', ordem: 0 }],
      produtos: [novoProduto({ id: 'p-1', nome: 'Risoto', categoriaId: 'cat-1' })],
    },
  });
}

describe('/api/admin/categorias e /api/admin/produtos', () => {
  it('exige perfil ADMIN', async () => {
    const resposta = await request(app())
      .get('/api/admin/produtos')
      .set('Authorization', await bearer(cozinha));

    expect(resposta.status).toBe(403);
  });

  it('cria categoria e produto e altera a disponibilidade', async () => {
    const servidor = app();
    const auth = await bearer(admin);

    const categoria = await request(servidor)
      .post('/api/admin/categorias')
      .set('Authorization', auth)
      .send({ nome: 'Bebidas' });
    expect(categoria.status).toBe(201);
    expect(categoria.body).toMatchObject({ nome: 'Bebidas', ordem: 0, totalProdutos: 0 });

    const produto = await request(servidor)
      .post('/api/admin/produtos')
      .set('Authorization', auth)
      .send({
        nome: 'Caipirinha',
        precoCentavos: 2290,
        setorPreparo: 'BAR',
        categoriaId: categoria.body.id,
        adicionais: [{ nome: 'Dose extra', precoCentavos: 900 }],
      });
    expect(produto.status).toBe(201);
    expect(produto.body).toMatchObject({ nome: 'Caipirinha', disponivel: true, descricao: null });

    const indisponivel = await request(servidor)
      .patch(`/api/admin/produtos/${produto.body.id}/disponibilidade`)
      .set('Authorization', auth)
      .send({ disponivel: false });
    expect(indisponivel.body.disponivel).toBe(false);

    const filtrados = await request(servidor)
      .get(`/api/admin/produtos?categoriaId=${categoria.body.id}`)
      .set('Authorization', auth);
    expect(filtrados.body.map((p: { nome: string }) => p.nome)).toEqual(['Caipirinha']);
  });

  it('valida preço em centavos', async () => {
    const resposta = await request(app())
      .post('/api/admin/produtos')
      .set('Authorization', await bearer(admin))
      .send({ nome: 'Pudim', precoCentavos: 16.9, setorPreparo: 'COZINHA', categoriaId: 'cat-1' });

    expect(resposta.status).toBe(400);
    expect(resposta.body.erro.campos.precoCentavos).toBe('O preço deve estar em centavos.');
  });

  it('não exclui categoria com produtos', async () => {
    const resposta = await request(app())
      .delete('/api/admin/categorias/cat-1')
      .set('Authorization', await bearer(admin));

    expect(resposta.status).toBe(409);
    expect(resposta.body.erro.codigo).toBe('CATEGORIA_COM_PRODUTOS');
  });

  it('exclui produto nunca pedido com 204', async () => {
    const resposta = await request(app())
      .delete('/api/admin/produtos/p-1')
      .set('Authorization', await bearer(admin));

    expect(resposta.status).toBe(204);
  });
});

describe('GET /api/mesas/:token/cardapio (UC02)', () => {
  it('é público e devolve o cardápio da mesa', async () => {
    const resposta = await request(app()).get('/api/mesas/token-5/cardapio');

    expect(resposta.status).toBe(200);
    expect(resposta.body.mesaNumero).toBe(5);
    expect(resposta.body.categorias[0].produtos[0].nome).toBe('Risoto');
  });

  it('responde 404 MESA_NAO_ENCONTRADA para token inválido', async () => {
    const resposta = await request(app()).get('/api/mesas/qualquer/cardapio');

    expect(resposta.status).toBe(404);
    expect(resposta.body.erro.codigo).toBe('MESA_NAO_ENCONTRADA');
  });
});
