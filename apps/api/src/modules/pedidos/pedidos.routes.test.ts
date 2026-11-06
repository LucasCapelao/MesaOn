import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { novoProduto } from '../../testes/cardapioEmMemoria';
import { criarAppDeTeste } from '../../testes/fakes';
import { novaMesa } from '../../testes/mesasEmMemoria';

function app() {
  return criarAppDeTeste({
    mesas: [novaMesa({ numero: 3, token: 'tk-3' })],
    cardapio: {
      categorias: [{ id: 'c', nome: 'Pratos', ordem: 0 }],
      produtos: [novoProduto({ id: 'p-1', nome: 'Risoto', categoriaId: 'c', precoCentavos: 5890 })],
    },
  });
}

describe('fluxo do cliente: acesso → pedido → acompanhamento (UC01, UC04, UC05)', () => {
  it('acessa a mesa sem corpo, faz o pedido e o vê na lista', async () => {
    const servidor = app();

    const acesso = await request(servidor).post('/api/mesas/tk-3/acesso');
    expect(acesso.status).toBe(200);
    expect(acesso.body).toMatchObject({
      mesa: { numero: 3, status: 'OCUPADA' },
      comanda: { status: 'ABERTA' },
    });

    const pedido = await request(servidor)
      .post('/api/mesas/tk-3/pedidos')
      .send({ itens: [{ produtoId: 'p-1', quantidade: 2, observacao: '  ' }] });
    expect(pedido.status).toBe(201);
    expect(pedido.body.itens[0]).toMatchObject({
      nomeProduto: 'Risoto',
      quantidade: 2,
      precoUnitCentavos: 5890,
      status: 'RECEBIDO',
      observacao: null,
      removidos: [],
      adicionais: [],
    });

    const lista = await request(servidor).get('/api/mesas/tk-3/pedidos');
    expect(lista.body).toHaveLength(1);
  });

  it('pedido sem acessar a mesa antes: 409 PEDIDO_NAO_PERMITIDO', async () => {
    const resposta = await request(app())
      .post('/api/mesas/tk-3/pedidos')
      .send({ itens: [{ produtoId: 'p-1', quantidade: 1 }] });

    expect(resposta.status).toBe(409);
    expect(resposta.body.erro.codigo).toBe('PEDIDO_NAO_PERMITIDO');
  });

  it('valida o corpo do pedido', async () => {
    const resposta = await request(app()).post('/api/mesas/tk-3/pedidos').send({ itens: [] });

    expect(resposta.status).toBe(400);
    expect(resposta.body.erro.mensagem).toBe('O pedido precisa ter pelo menos um item.');
  });

  it('valida a quantidade de cada item', async () => {
    const resposta = await request(app())
      .post('/api/mesas/tk-3/pedidos')
      .send({ itens: [{ produtoId: 'p-1', quantidade: 0 }] });

    expect(resposta.body.erro.campos).toEqual({ 'itens.0.quantidade': 'A quantidade mínima é 1.' });
  });
});
