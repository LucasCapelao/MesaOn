import type { PedidoDTO } from '@mesaon/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { definirRespostaAck, eventoDoServidor, socketsAbertos } from '../../testes/socketFalso';
import { renderizarApp, simularApi } from '../../testes/utilitarios';

const pedidoCom = (status: 'RECEBIDO' | 'EM_PREPARO' | 'CANCELADO'): PedidoDTO[] => [
  {
    id: 'ped-1',
    criadoEm: '2026-11-06T20:30:00Z',
    itens: [
      {
        id: 'it-1',
        produtoId: 'p',
        nomeProduto: 'Risoto',
        setorPreparo: 'COZINHA',
        quantidade: 1,
        precoUnitCentavos: 5890,
        removidos: [],
        adicionais: [],
        observacao: null,
        status,
        atualizadoEm: '2026-11-06T20:30:00Z',
      },
    ],
  },
];

function abrir(pedidos: () => PedidoDTO[], rotas: Parameters<typeof simularApi>[0] = {}) {
  return simularApi({
    'POST /api/mesas/tk/acesso': {
      status: 200,
      corpo: {
        mesa: { numero: 7, status: 'OCUPADA' },
        comanda: { id: 'c', status: 'ABERTA', abertaEm: '' },
      },
    },
    'GET /api/mesas/tk/pedidos': () => ({ status: 200, corpo: pedidos() }),
    ...rotas,
  });
}

describe('tempo real do cliente (UC05, RF07)', () => {
  it('entra na sala da mesa ao conectar e de novo ao reconectar (RNF09)', async () => {
    abrir(() => []);
    renderizarApp('/mesa/tk/pedidos');
    await screen.findByText('Você ainda não fez pedidos nesta mesa.');

    const [socket] = [...socketsAbertos];
    await waitFor(() =>
      expect(socket?.emitidos).toEqual([
        { evento: 'entrar:mesa', dados: { token: 'tk', comandaId: 'c' } },
      ]),
    );
    socket!.conectar();
    expect(socket!.emitidos).toHaveLength(2);
  });

  it('ao reconectar, recarrega os pedidos mas não refaz o acesso (que abriria outra comanda)', async () => {
    const fetchFalso = abrir(() => []);
    renderizarApp('/mesa/tk/pedidos');
    await screen.findByText('Você ainda não fez pedidos nesta mesa.');
    const chamadas = (caminho: string) =>
      fetchFalso.mock.calls.filter(([url]) => url === caminho).length;
    const pedidosAntes = chamadas('/api/mesas/tk/pedidos');

    [...socketsAbertos][0]!.conectar();

    await waitFor(() => expect(chamadas('/api/mesas/tk/pedidos')).toBeGreaterThan(pedidosAntes));
    expect(chamadas('/api/mesas/tk/acesso')).toBe(1);
  });
});

describe('fim da sessão do cliente (UC13 passo 8)', () => {
  it('comanda:encerrada mostra "Conta encerrada", apaga o carrinho e não reabre ao recarregar', async () => {
    localStorage.setItem('mesaon:carrinho:tk', JSON.stringify([{ chave: 'x' }]));
    const fetchFalso = abrir(() => []);
    const { unmount } = renderizarApp('/mesa/tk/pedidos');
    await screen.findByText('Você ainda não fez pedidos nesta mesa.');

    eventoDoServidor('comanda:encerrada', { comandaId: 'c' });

    expect(await screen.findByRole('heading', { name: 'Conta encerrada' })).toBeInTheDocument();
    expect(localStorage.getItem('mesaon:carrinho:tk')).toBeNull();

    // Recarregar a página (mesma aba) não abre uma comanda nova para quem já pagou.
    unmount();
    renderizarApp('/mesa/tk');
    expect(await screen.findByRole('heading', { name: 'Conta encerrada' })).toBeInTheDocument();
    expect(fetchFalso.mock.calls.filter(([url]) => url === '/api/mesas/tk/acesso')).toHaveLength(1);

    // O próximo cliente pode começar um atendimento novo.
    fireEvent.click(screen.getByRole('button', { name: 'Começar novo atendimento' }));
    await waitFor(() =>
      expect(fetchFalso.mock.calls.filter(([url]) => url === '/api/mesas/tk/acesso')).toHaveLength(
        2,
      ),
    );
  });

  it('ignora o encerramento de outra comanda', async () => {
    abrir(() => []);
    renderizarApp('/mesa/tk/pedidos');
    await screen.findByText('Você ainda não fez pedidos nesta mesa.');

    eventoDoServidor('comanda:encerrada', { comandaId: 'outra' });

    expect(screen.getByRole('heading', { name: 'Meus pedidos' })).toBeInTheDocument();
  });

  it('se a conta foi encerrada enquanto estava desconectado, encerra ao reconectar', async () => {
    abrir(() => []);
    renderizarApp('/mesa/tk/pedidos');
    await screen.findByText('Você ainda não fez pedidos nesta mesa.');

    definirRespostaAck({
      ok: false,
      comandaEncerrada: true,
      mensagem: 'Esta conta foi encerrada.',
    });
    [...socketsAbertos][0]!.conectar();

    expect(await screen.findByRole('heading', { name: 'Conta encerrada' })).toBeInTheDocument();
  });
});

describe('tempo real do cliente: itens', () => {
  it('atualiza o status quando a cozinha muda o item', async () => {
    let status: 'RECEBIDO' | 'EM_PREPARO' = 'RECEBIDO';
    abrir(() => pedidoCom(status));
    renderizarApp('/mesa/tk/pedidos');
    expect(await screen.findByText('Recebido')).toBeInTheDocument();

    status = 'EM_PREPARO';
    eventoDoServidor('item:status', { itemId: 'it-1', status: 'EM_PREPARO', atualizadoEm: '' });

    expect(await screen.findByText('Em preparo')).toBeInTheDocument();
  });

  it('cancela item Recebido após confirmar (RF08, RN05)', async () => {
    let status: 'RECEBIDO' | 'CANCELADO' = 'RECEBIDO';
    const fetchFalso = abrir(() => pedidoCom(status), {
      'DELETE /api/mesas/tk/itens/it-1': () => {
        status = 'CANCELADO';
        return { status: 204 };
      },
    });
    renderizarApp('/mesa/tk/pedidos');

    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar item' }));
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Cancelar Risoto?' })).getByRole('button', {
        name: 'Sim, cancelar',
      }),
    );

    expect(await screen.findByText('Cancelado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancelar item' })).not.toBeInTheDocument();
    expect(fetchFalso.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(true);
  });

  it('item em preparo não oferece cancelamento', async () => {
    abrir(() => pedidoCom('EM_PREPARO'));
    renderizarApp('/mesa/tk/pedidos');

    expect(await screen.findByText('Em preparo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancelar item' })).not.toBeInTheDocument();
  });
});
