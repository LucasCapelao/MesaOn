import type { ContaDTO } from '@mesaon/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderizarApp, simularApi } from '../../testes/utilitarios';

const contaBase = (dados: Partial<ContaDTO> = {}): ContaDTO => ({
  comandaId: 'c',
  mesaNumero: 7,
  statusComanda: 'ABERTA',
  itens: [
    {
      id: 'i-1',
      nomeProduto: 'Risoto',
      quantidade: 2,
      precoUnitCentavos: 4000,
      totalCentavos: 8000,
      removidos: [],
      adicionais: [{ nome: 'Parmesão', precoCentavos: 500 }],
      status: 'ENTREGUE',
    },
    {
      id: 'i-2',
      nomeProduto: 'Suco',
      quantidade: 1,
      precoUnitCentavos: 1200,
      totalCentavos: 1200,
      removidos: [],
      adicionais: [],
      status: 'ENTREGUE',
    },
  ],
  subtotalCentavos: 9200,
  taxaServicoPercentual: 10,
  taxaServicoCentavos: 920,
  totalCentavos: 10120,
  itensPendentes: 0,
  ...dados,
});

function abrir(conta: ContaDTO, rotas: Parameters<typeof simularApi>[0] = {}) {
  return simularApi({
    'POST /api/mesas/tk/acesso': {
      status: 200,
      corpo: {
        mesa: { numero: 7, status: 'OCUPADA' },
        comanda: { id: 'c', status: conta.statusComanda, abertaEm: '' },
      },
    },
    'GET /api/mesas/tk/conta': { status: 200, corpo: conta },
    'GET /api/mesas/tk/cardapio': { status: 200, corpo: { mesaNumero: 7, categorias: [] } },
    'POST /api/mesas/tk/fechamento': {
      status: 200,
      corpo: { ...conta, statusComanda: 'FECHAMENTO_SOLICITADO' },
    },
    ...rotas,
  });
}

const pedidosDeConta = (fetchFalso: ReturnType<typeof abrir>) =>
  fetchFalso.mock.calls.filter(([url]) => url === '/api/mesas/tk/fechamento');

describe('conta do cliente (UC07, RF10, RN11)', () => {
  it('mostra itens, subtotal, taxa de serviço e total', async () => {
    abrir(contaBase());
    renderizarApp('/mesa/tk/conta');

    expect(await screen.findByText('2× Risoto')).toBeInTheDocument();
    expect(screen.getByText('com parmesão')).toBeInTheDocument();
    expect(screen.getByText('Taxa de serviço (10%)')).toBeInTheDocument();
    expect(screen.getByText('Total').parentElement).toHaveTextContent('R$ 101,20');
  });

  it('o cardápio leva à conta', async () => {
    abrir(contaBase());
    renderizarApp('/mesa/tk');

    fireEvent.click(await screen.findByRole('link', { name: 'Conta' }));

    expect(await screen.findByRole('heading', { name: 'Conta' })).toBeInTheDocument();
  });
});

describe('pedir a conta (UC08, RF11, RN04)', () => {
  it('pede a conta, mostra "Garçom a caminho" e o cardápio passa a recusar pedidos', async () => {
    const fetchFalso = abrir(contaBase());
    renderizarApp('/mesa/tk/conta');

    fireEvent.click(await screen.findByRole('button', { name: 'Pedir a conta' }));

    const aviso = await screen.findByRole('status', { name: 'Conta pedida' });
    expect(aviso).toHaveTextContent('Garçom a caminho');
    expect(aviso).toHaveTextContent('R$ 101,20');
    expect(pedidosDeConta(fetchFalso)).toHaveLength(1);

    fireEvent.click(screen.getByRole('link', { name: /Voltar/ }));
    expect(await screen.findByText(/Conta pedida: o garçom está a caminho/)).toBeInTheDocument();
  });

  it('com itens a caminho, avisa e pede confirmação (UC08-E1)', async () => {
    const fetchFalso = abrir(contaBase({ itensPendentes: 1 }));
    renderizarApp('/mesa/tk/conta');

    fireEvent.click(await screen.findByRole('button', { name: 'Pedir a conta' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Ainda há 1 item a caminho.');
    expect(pedidosDeConta(fetchFalso)).toHaveLength(0);

    // A1: desiste
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Pedir a conta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pedir a conta mesmo assim' }));
    await waitFor(() => expect(pedidosDeConta(fetchFalso)).toHaveLength(1));
  });

  it('com a conta já pedida, mostra o total a pagar sem o botão', async () => {
    abrir(contaBase({ statusComanda: 'FECHAMENTO_SOLICITADO' }));
    renderizarApp('/mesa/tk/conta');

    expect(await screen.findByRole('status', { name: 'Conta pedida' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pedir a conta' })).not.toBeInTheDocument();
  });

  it('sem pedidos, convida a ver o cardápio', async () => {
    abrir(contaBase({ itens: [], subtotalCentavos: 0, taxaServicoCentavos: 0, totalCentavos: 0 }));
    renderizarApp('/mesa/tk/conta');

    expect(await screen.findByText('Você ainda não fez pedidos nesta mesa.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pedir a conta' })).not.toBeInTheDocument();
  });

  it('mostra o erro da API', async () => {
    abrir(contaBase(), {
      'POST /api/mesas/tk/fechamento': {
        status: 422,
        corpo: {
          erro: { codigo: 'CONTA_VAZIA', mensagem: 'Faça um pedido antes de pedir a conta.' },
        },
      },
    });
    renderizarApp('/mesa/tk/conta');

    fireEvent.click(await screen.findByRole('button', { name: 'Pedir a conta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Faça um pedido antes de pedir a conta.',
    );
  });
});
