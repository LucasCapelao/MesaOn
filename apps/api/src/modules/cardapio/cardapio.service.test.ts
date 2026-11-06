import { SetorPreparo, StatusMesa } from '@mesaon/shared';
import { describe, expect, it } from 'vitest';
import { criarRepositoriosEmMemoria } from '../../testes/fakes';
import { novoProduto } from '../../testes/cardapioEmMemoria';
import { novaMesa } from '../../testes/mesasEmMemoria';
import { criarCardapioService } from './cardapio.service';

const bebidas = { id: 'cat-bebidas', nome: 'Bebidas', ordem: 2 };
const pratos = { id: 'cat-pratos', nome: 'Pratos', ordem: 1 };
const vazia = { id: 'cat-vazia', nome: 'Sobremesas', ordem: 3 };

const hamburguer = novoProduto({
  id: 'p-hamburguer',
  nome: 'Hambúrguer',
  categoriaId: pratos.id,
  precoCentavos: 4290,
  ingredientes: [{ id: 'i-picles', nome: 'Picles', removivel: true }],
  adicionais: [{ id: 'a-bacon', nome: 'Bacon', precoCentavos: 700 }],
});
const suco = novoProduto({
  id: 'p-suco',
  nome: 'Suco',
  categoriaId: bebidas.id,
  setorPreparo: SetorPreparo.BAR,
  disponivel: false,
});

function montar(opcoes: { produtosPedidos?: string[] } = {}) {
  const mesa = novaMesa({ numero: 7, token: 'token-mesa-7' });
  const dados = criarRepositoriosEmMemoria({
    mesas: [mesa, novaMesa({ numero: 8, token: 'token-inativa', ativa: false })],
    cardapio: {
      categorias: [bebidas, pratos, vazia],
      produtos: [hamburguer, suco],
      produtosPedidos: opcoes.produtosPedidos,
    },
  });
  return { service: criarCardapioService(dados.repositorios), ...dados };
}

describe('cardapioService — categorias (UC17, RF26)', () => {
  it('lista em ordem de exibição com o total de produtos', async () => {
    const { service } = montar();

    expect(await service.listarCategorias()).toEqual([
      { ...pratos, totalProdutos: 1 },
      { ...bebidas, totalProdutos: 1 },
      { ...vazia, totalProdutos: 0 },
    ]);
  });

  it('cria e atualiza parcialmente', async () => {
    const { service } = montar();

    const criada = await service.criarCategoria({ nome: 'Entradas', ordem: 0 });
    const atualizada = await service.atualizarCategoria(criada.id, { nome: 'Petiscos' });

    expect(atualizada).toMatchObject({ nome: 'Petiscos', ordem: 0, totalProdutos: 0 });
  });

  it('exclui categoria vazia', async () => {
    const { service, cardapio } = montar();

    await service.excluirCategoria(vazia.id);

    expect(cardapio.categorias.has(vazia.id)).toBe(false);
  });

  it('não exclui categoria com produtos', async () => {
    const { service } = montar();

    await expect(service.excluirCategoria(pratos.id)).rejects.toMatchObject({
      status: 409,
      codigo: 'CATEGORIA_COM_PRODUTOS',
    });
  });

  it('falha com CATEGORIA_NAO_ENCONTRADA', async () => {
    const { service } = montar();

    await expect(service.atualizarCategoria('x', { nome: 'X' })).rejects.toMatchObject({
      status: 404,
    });
    await expect(service.excluirCategoria('x')).rejects.toMatchObject({ status: 404 });
  });
});

describe('cardapioService — produtos (UC17, RF26–RF28)', () => {
  const novo = {
    nome: 'Batata frita',
    precoCentavos: 2990,
    setorPreparo: SetorPreparo.COZINHA,
    disponivel: true,
    categoriaId: pratos.id,
    ingredientes: [{ id: 'ignorado', nome: 'Sal', removivel: true }],
    adicionais: [{ nome: 'Cheddar', precoCentavos: 600 }],
  };

  it('lista todos ou filtra por categoria', async () => {
    const { service } = montar();

    expect((await service.listarProdutos()).map((p) => p.nome)).toEqual(['Hambúrguer', 'Suco']);
    expect((await service.listarProdutos({ categoriaId: bebidas.id })).map((p) => p.nome)).toEqual([
      'Suco',
    ]);
  });

  it('cria produto com ingredientes e adicionais, ignorando ids enviados', async () => {
    const { service } = montar();

    const produto = await service.criarProduto(novo);

    expect(produto).toMatchObject({ nome: 'Batata frita', precoCentavos: 2990 });
    expect(produto.ingredientes[0]?.id).not.toBe('ignorado');
    expect(produto.adicionais).toEqual([
      { id: expect.any(String), nome: 'Cheddar', precoCentavos: 600 },
    ]);
  });

  it('recusa categoria inexistente com 422', async () => {
    const { service } = montar();

    await expect(service.criarProduto({ ...novo, categoriaId: 'x' })).rejects.toMatchObject({
      status: 422,
      codigo: 'CATEGORIA_NAO_ENCONTRADA',
    });
    await expect(
      service.atualizarProduto(hamburguer.id, { categoriaId: 'x' }),
    ).rejects.toMatchObject({
      status: 422,
    });
  });

  it('atualiza mantendo os ids dos ingredientes e adicionais existentes', async () => {
    const { service } = montar();

    const atualizado = await service.atualizarProduto(hamburguer.id, {
      precoCentavos: 4590,
      ingredientes: [
        { id: 'i-picles', nome: 'Picles em conserva', removivel: true },
        { nome: 'Cebola', removivel: true },
      ],
      adicionais: [],
    });

    expect(atualizado.precoCentavos).toBe(4590);
    expect(atualizado.ingredientes).toContainEqual({
      id: 'i-picles',
      nome: 'Picles em conserva',
      removivel: true,
    });
    expect(atualizado.ingredientes).toHaveLength(2);
    expect(atualizado.adicionais).toEqual([]);
  });

  it('recusa ingrediente ou adicional de outro produto', async () => {
    const { service } = montar();

    await expect(
      service.atualizarProduto(suco.id, {
        ingredientes: [{ id: 'i-picles', nome: 'Picles', removivel: true }],
      }),
    ).rejects.toMatchObject({ status: 422, codigo: 'PERSONALIZACAO_INVALIDA' });
    await expect(
      service.atualizarProduto(suco.id, {
        adicionais: [{ id: 'a-bacon', nome: 'Bacon', precoCentavos: 1 }],
      }),
    ).rejects.toMatchObject({ codigo: 'PERSONALIZACAO_INVALIDA' });
  });

  it('marca como indisponível sem excluir (RF28)', async () => {
    const { service, cardapio } = montar();

    const produto = await service.alterarDisponibilidade(hamburguer.id, false);

    expect(produto.disponivel).toBe(false);
    expect(cardapio.produtos.has(hamburguer.id)).toBe(true);
  });

  it('exclui produto nunca pedido', async () => {
    const { service, cardapio } = montar();

    await service.excluirProduto(suco.id);

    expect(cardapio.produtos.has(suco.id)).toBe(false);
  });

  it('não exclui produto que já foi pedido', async () => {
    const { service } = montar({ produtosPedidos: [hamburguer.id] });

    await expect(service.excluirProduto(hamburguer.id)).rejects.toMatchObject({
      status: 409,
      codigo: 'PRODUTO_COM_PEDIDOS',
    });
  });

  it('falha com PRODUTO_NAO_ENCONTRADO', async () => {
    const { service } = montar();

    await expect(service.buscarProduto('x')).rejects.toMatchObject({
      codigo: 'PRODUTO_NAO_ENCONTRADO',
    });
    await expect(service.atualizarProduto('x', {})).rejects.toMatchObject({ status: 404 });
    await expect(service.alterarDisponibilidade('x', true)).rejects.toMatchObject({ status: 404 });
    await expect(service.excluirProduto('x')).rejects.toMatchObject({ status: 404 });
  });
});

describe('cardapioService.cardapioDaMesa (UC02, RF02)', () => {
  it('devolve categorias com produtos, na ordem, incluindo os indisponíveis', async () => {
    const { service } = montar();

    const cardapio = await service.cardapioDaMesa('token-mesa-7');

    expect(cardapio.mesaNumero).toBe(7);
    expect(cardapio.categorias.map((c) => c.nome)).toEqual(['Pratos', 'Bebidas']);
    expect(cardapio.categorias[1]?.produtos[0]).toMatchObject({ nome: 'Suco', disponivel: false });
    expect(cardapio.categorias[0]?.produtos[0]).not.toHaveProperty('categoriaId');
  });

  it.each([
    ['token inexistente', 'nao-existe'],
    ['mesa desativada', 'token-inativa'],
  ])('responde MESA_NAO_ENCONTRADA para %s', async (_caso, token) => {
    const { service } = montar();

    await expect(service.cardapioDaMesa(token)).rejects.toMatchObject({
      status: 404,
      codigo: 'MESA_NAO_ENCONTRADA',
    });
  });

  it('bloqueia mesa aguardando limpeza (RN03)', async () => {
    const { service, mesas } = montar();
    mesas.get('mesa-7')!.status = StatusMesa.AGUARDANDO_LIMPEZA;

    await expect(service.cardapioDaMesa('token-mesa-7')).rejects.toMatchObject({
      status: 409,
      codigo: 'MESA_EM_LIMPEZA',
    });
  });
});
