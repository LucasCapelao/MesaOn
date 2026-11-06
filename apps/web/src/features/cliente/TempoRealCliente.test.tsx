import type { PedidoDTO } from '@mesaon/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { eventoDoServidor, socketsAbertos } from '../../testes/socketFalso';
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
      expect(socket?.emitidos).toEqual([{ evento: 'entrar:mesa', dados: { token: 'tk' } }]),
    );
    socket!.conectar();
    expect(socket!.emitidos).toHaveLength(2);
  });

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
