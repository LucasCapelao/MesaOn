import { Perfil, type MesaResumoDTO, type PainelGarcomDTO } from '@mesaon/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { eventoDoServidor } from '../../testes/socketFalso';
import { logarComo, renderizarApp, usuarioFalso } from '../../testes/utilitarios';

const minutosAtras = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

const painel: PainelGarcomDTO = {
  chamados: [
    {
      id: 'ch-1',
      comandaId: 'c-3',
      mesaNumero: 3,
      tipo: 'FECHAMENTO',
      status: 'ABERTO',
      criadoEm: minutosAtras(9),
    },
    {
      id: 'ch-2',
      comandaId: 'c-5',
      mesaNumero: 5,
      tipo: 'CHAMADO',
      status: 'ABERTO',
      criadoEm: minutosAtras(2),
    },
  ],
  itensProntos: [
    {
      id: 'it-1',
      mesaNumero: 5,
      nomeProduto: 'Risoto',
      quantidade: 2,
      setorPreparo: 'COZINHA',
      atualizadoEm: minutosAtras(1),
    },
  ],
  mesasAguardandoLimpeza: [{ id: 'm-8', numero: 8, capacidade: 4, status: 'AGUARDANDO_LIMPEZA' }],
};

const mesas: MesaResumoDTO[] = [
  { id: 'm-3', numero: 3, capacidade: 2, status: 'AGUARDANDO_ATENDIMENTO' },
  { id: 'm-8', numero: 8, capacidade: 4, status: 'AGUARDANDO_LIMPEZA' },
];

function abrir(rotas: Parameters<typeof logarComo>[1] = {}) {
  const fetchFalso = logarComo(usuarioFalso(Perfil.GARCOM), {
    'GET /api/garcom/painel': { status: 200, corpo: painel },
    'GET /api/mesas': { status: 200, corpo: mesas },
    ...rotas,
  });
  renderizarApp('/garcom');
  return fetchFalso;
}

const chamadasPainel = (fetchFalso: ReturnType<typeof abrir>) =>
  fetchFalso.mock.calls.filter(([url]) => url === '/api/garcom/painel').length;

describe('PaginaGarcom (UC10–UC12)', () => {
  it('lista chamados por espera, com contadores nas abas (RF17)', async () => {
    abrir();

    const chamados = await screen.findByRole('region', { name: 'Chamados' });
    const cartoes = within(chamados).getAllByRole('article');
    expect(cartoes.map((c) => c.getAttribute('aria-label'))).toEqual([
      'Mesa 3: Pediu a conta',
      'Mesa 5: Chamou o garçom',
    ]);
    expect(cartoes[0]).toHaveTextContent('há 9 min');
    expect(within(cartoes[0]!).queryByRole('button', { name: 'Atender' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Chamados\s*2/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Prontos\s*1/ })).toBeInTheDocument();
  });

  it('atende um chamado comum (UC11)', async () => {
    const fetchFalso = abrir({ 'PATCH /api/chamados/ch-2/atender': { status: 200, corpo: {} } });

    fireEvent.click(await screen.findByRole('button', { name: 'Atender' }));

    await waitFor(() =>
      expect(fetchFalso).toHaveBeenCalledWith(
        '/api/chamados/ch-2/atender',
        expect.objectContaining({ method: 'PATCH' }),
      ),
    );
  });

  it('mostra o erro quando outro garçom atendeu antes', async () => {
    abrir({
      'PATCH /api/chamados/ch-2/atender': {
        status: 409,
        corpo: {
          erro: {
            codigo: 'CHAMADO_JA_ATENDIDO',
            mensagem: 'Este chamado já foi atendido por outro garçom.',
          },
        },
      },
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Atender' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('já foi atendido por outro garçom');
  });

  it('confirma a entrega de item pronto (UC12)', async () => {
    const fetchFalso = abrir({ 'PATCH /api/itens/it-1/entregar': { status: 200, corpo: {} } });

    fireEvent.click(await screen.findByRole('tab', { name: /Prontos/ }));
    expect(screen.getByRole('article', { name: 'Mesa 5: 2× Risoto' })).toHaveTextContent(
      'Cozinha, pronto há 1 min',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Entregue' }));

    await waitFor(() =>
      expect(fetchFalso).toHaveBeenCalledWith(
        '/api/itens/it-1/entregar',
        expect.objectContaining({ method: 'PATCH' }),
      ),
    );
  });

  it('o pedido de conta leva ao encerramento com a mesa e a comanda do chamado (UC13)', async () => {
    abrir();

    const link = await screen.findByRole('link', { name: 'Encerrar conta da mesa 3' });

    expect(link).toHaveAttribute('href', '/garcom/encerrar?comanda=c-3&mesa=3');
    expect(screen.getByRole('link', { name: 'Encerrar conta lendo o QR Code' })).toHaveAttribute(
      'href',
      '/garcom/encerrar',
    );
  });

  it('registra a limpeza da mesa na aba Mesas (UC14)', async () => {
    const fetchFalso = abrir({
      'PATCH /api/mesas/m-8/liberar': {
        status: 200,
        corpo: { id: 'm-8', numero: 8, capacidade: 4, status: 'LIVRE' },
      },
    });

    fireEvent.click(await screen.findByRole('tab', { name: /Mesas\s*1/ }));
    const cartao = screen.getByRole('article', { name: 'Mesa 8 aguardando limpeza' });
    fireEvent.click(within(cartao).getByRole('button', { name: 'Mesa limpa' }));

    await waitFor(() =>
      expect(fetchFalso).toHaveBeenCalledWith(
        '/api/mesas/m-8/liberar',
        expect.objectContaining({ method: 'PATCH' }),
      ),
    );
  });

  it('mostra o mapa de mesas na aba Mesas', async () => {
    abrir();

    fireEvent.click(await screen.findByRole('tab', { name: /Mesas/ }));

    expect(
      await screen.findByRole('listitem', { name: 'Mesa 8: Aguardando limpeza' }),
    ).toBeInTheDocument();
  });

  it('recarrega o painel quando chega um chamado ou um item pronto (RF16)', async () => {
    const fetchFalso = abrir();
    await screen.findByRole('region', { name: 'Chamados' });
    const antes = chamadasPainel(fetchFalso);

    eventoDoServidor('chamado:novo', { chamadoId: 'ch-9', mesaNumero: 7, tipo: 'CHAMADO' });
    await waitFor(() => expect(chamadasPainel(fetchFalso)).toBeGreaterThan(antes));

    const depois = chamadasPainel(fetchFalso);
    eventoDoServidor('notificacao:item-pronto', {
      itemId: 'x',
      mesaNumero: 7,
      nomeProduto: 'Suco',
      quantidade: 1,
    });
    await waitFor(() => expect(chamadasPainel(fetchFalso)).toBeGreaterThan(depois));
  });
});
