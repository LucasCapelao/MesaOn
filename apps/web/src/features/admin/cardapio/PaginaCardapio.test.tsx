import { Perfil, type CategoriaDTO, type ProdutoDTO } from '@mesaon/shared';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { logarComo, renderizarApp, usuarioFalso } from '../../../testes/utilitarios';

const categorias: CategoriaDTO[] = [
  { id: 'c-pratos', nome: 'Pratos', ordem: 0, totalProdutos: 1 },
  { id: 'c-bebidas', nome: 'Bebidas', ordem: 1, totalProdutos: 0 },
];

const hamburguer: ProdutoDTO = {
  id: 'p-1',
  nome: 'Hambúrguer',
  descricao: null,
  fotoUrl: null,
  precoCentavos: 4290,
  setorPreparo: 'COZINHA',
  disponivel: false,
  categoriaId: 'c-pratos',
  ingredientes: [{ id: 'i-1', nome: 'Picles', removivel: true }],
  adicionais: [{ id: 'a-1', nome: 'Bacon', precoCentavos: 700 }],
};

function abrir(rotasExtras = {}) {
  const fetchFalso = logarComo(usuarioFalso(Perfil.ADMIN), {
    'GET /api/admin/categorias': { status: 200, corpo: categorias },
    'GET /api/admin/produtos?categoriaId=c-pratos': { status: 200, corpo: [hamburguer] },
    'GET /api/admin/produtos?categoriaId=c-bebidas': { status: 200, corpo: [] },
    ...rotasExtras,
  });
  renderizarApp('/admin/cardapio');
  return fetchFalso;
}

describe('PaginaCardapio (UC17)', () => {
  it('lista os produtos da primeira categoria com preço em reais e indisponibilidade', async () => {
    abrir();

    expect(await screen.findByText('Hambúrguer')).toBeInTheDocument();
    expect(
      screen.getByText(/R\$ 42,90 · Cozinha · 1 ingredientes · 1 adicionais/),
    ).toBeInTheDocument();
    expect(screen.getByText('Indisponível')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Marcar disponível' })).toBeInTheDocument();
  });

  it('troca de categoria', async () => {
    abrir();
    await screen.findByText('Hambúrguer');

    fireEvent.click(screen.getByRole('button', { name: /Bebidas/ }));

    expect(await screen.findByText('Nenhum produto nesta categoria.')).toBeInTheDocument();
  });

  it('cria produto convertendo os preços em reais para centavos', async () => {
    const fetchFalso = abrir({
      'POST /api/admin/produtos': (init: RequestInit | undefined) => ({
        status: 201,
        corpo: { ...hamburguer, ...JSON.parse(init!.body as string), id: 'p-novo' },
      }),
    });
    await screen.findByText('Hambúrguer');

    fireEvent.click(screen.getByRole('button', { name: '+ Novo produto' }));
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Batata frita' } });
    fireEvent.change(screen.getByLabelText('Preço (R$)'), { target: { value: '29,90' } });
    fireEvent.click(screen.getByRole('button', { name: '+ Adicional' }));
    fireEvent.change(screen.getByLabelText('Adicional 1'), { target: { value: 'Cheddar' } });
    const linhaAdicional = screen.getByLabelText('Adicional 1').closest('.flex-wrap')!;
    fireEvent.change(within(linhaAdicional as HTMLElement).getByLabelText('Preço (R$)'), {
      target: { value: '6' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar produto' }));

    await screen.findByRole('button', { name: '+ Novo produto' });
    const chamada = fetchFalso.mock.calls.find(([, init]) => init?.method === 'POST')!;
    expect(JSON.parse(chamada[1]!.body as string)).toMatchObject({
      nome: 'Batata frita',
      precoCentavos: 2990,
      setorPreparo: 'COZINHA',
      categoriaId: 'c-pratos',
      adicionais: [{ nome: 'Cheddar', precoCentavos: 600 }],
    });
  });

  it('mostra erro de preço inválido sem chamar a API', async () => {
    const fetchFalso = abrir();
    await screen.findByText('Hambúrguer');

    fireEvent.click(screen.getByRole('button', { name: '+ Novo produto' }));
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Batata frita' } });
    fireEvent.change(screen.getByLabelText('Preço (R$)'), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar produto' }));

    expect(await screen.findByText('Informe o preço, por exemplo 24,90.')).toBeInTheDocument();
    expect(fetchFalso.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  it('pede confirmação e mostra o erro da API ao excluir produto já pedido', async () => {
    abrir({
      'DELETE /api/admin/produtos/p-1': {
        status: 409,
        corpo: {
          erro: {
            codigo: 'PRODUTO_COM_PEDIDOS',
            mensagem:
              'Este produto já foi pedido e não pode ser excluído. Marque-o como indisponível.',
          },
        },
      },
    });
    await screen.findByText('Hambúrguer');

    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    const confirmacao = screen.getByRole('group', { name: 'Excluir Hambúrguer?' });
    fireEvent.click(within(confirmacao).getByRole('button', { name: 'Excluir' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Marque-o como indisponível.');
  });
});
