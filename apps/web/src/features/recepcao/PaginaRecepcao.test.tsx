import { Perfil, type MesaResumoDTO, type ReservaDTO } from '@mesaon/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { dataLocal, paraIso } from '../../lib/datas';
import { eventoDoServidor } from '../../testes/socketFalso';
import { logarComo, renderizarApp, usuarioFalso } from '../../testes/utilitarios';

const hoje = dataLocal();
const amanha = dataLocal(new Date(Date.now() + 24 * 60 * 60_000));
// Daqui a 2 h, hoje (o teste roda em qualquer horário; se virar o dia, a reserva é de amanhã).
const daquiDuasHoras = new Date(Date.now() + 2 * 60 * 60_000);

const mesas: MesaResumoDTO[] = [
  { id: 'm-1', numero: 1, capacidade: 2, status: 'LIVRE' },
  { id: 'm-2', numero: 2, capacidade: 4, status: 'RESERVADA' },
  { id: 'm-3', numero: 3, capacidade: 6, status: 'OCUPADA' },
];

const reserva = (dados: Partial<ReservaDTO> = {}): ReservaDTO => ({
  id: 'r-1',
  mesaId: 'm-2',
  mesaNumero: 2,
  nomeCliente: 'Ana Souza',
  telefone: '11987654321',
  dataHora: daquiDuasHoras.toISOString(),
  pessoas: 3,
  status: 'ATIVA',
  criadaEm: new Date().toISOString(),
  ...dados,
});

function abrir(perfil: Perfil = Perfil.RECEPCAO, rotas: Parameters<typeof logarComo>[1] = {}) {
  const fetchFalso = logarComo(usuarioFalso(perfil), {
    'GET /api/mesas': { status: 200, corpo: mesas },
    'GET /api/mesas?status=LIVRE': {
      status: 200,
      corpo: mesas.filter((m) => m.status === 'LIVRE'),
    },
    'GET /api/mesas?capacidadeMin=4': {
      status: 200,
      corpo: mesas.filter((m) => m.capacidade >= 4),
    },
    [`GET /api/reservas?data=${hoje}`]: {
      status: 200,
      corpo: [reserva(), reserva({ id: 'r-2', nomeCliente: 'Caio Melo', status: 'EXPIRADA' })],
    },
    [`GET /api/reservas?data=${amanha}`]: { status: 200, corpo: [] },
    ...rotas,
  });
  renderizarApp('/recepcao');
  return fetchFalso;
}

const chamadas = (fetchFalso: ReturnType<typeof abrir>, url: string) =>
  fetchFalso.mock.calls.filter(([u]) => u === url);

describe('mapa de mesas da recepção (UC15, RF22, RF23)', () => {
  it('mostra cada mesa com status, lugares e a reserva do dia, e conta por status', async () => {
    abrir();

    const mapa = await screen.findByRole('list', { name: 'Mesas' });
    expect(
      within(mapa)
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label')),
    ).toEqual([
      'Mesa 1: Livre, 2 lugares. Reservar esta mesa',
      expect.stringMatching(/^Mesa 2: Reservada, 4 lugares, reserva às \d\d:\d\d\. Reservar/),
      'Mesa 3: Ocupada, 6 lugares. Reservar esta mesa',
    ]);
    expect(within(mapa).getAllByRole('button')[1]).toHaveTextContent(/Reserva às \d\d:\d\d, Ana/);
    expect(screen.getByRole('button', { name: 'Todas 3' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Livres 1' })).toBeInTheDocument();
  });

  it('filtra por status e por capacidade pela API (RF23)', async () => {
    const fetchFalso = abrir();
    await screen.findByRole('button', { name: /^Mesa 3/ });

    fireEvent.click(screen.getByRole('button', { name: 'Livres 1' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Mesa 3/ })).toBeNull());
    expect(screen.getByRole('button', { name: /^Mesa 1/ })).toBeInTheDocument();
    expect(chamadas(fetchFalso, '/api/mesas?status=LIVRE')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Todas 3' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Lugares' }), { target: { value: '4' } });
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Mesa 1/ })).toBeNull());
    expect(screen.getByRole('button', { name: /^Mesa 2/ })).toBeInTheDocument();
  });

  it('atualiza o mapa e as reservas quando uma mesa muda de status (tempo real)', async () => {
    const fetchFalso = abrir();
    await screen.findByRole('button', { name: /^Mesa 1/ });
    const mapaAntes = chamadas(fetchFalso, '/api/mesas').length;
    const reservasAntes = chamadas(fetchFalso, `/api/reservas?data=${hoje}`).length;

    eventoDoServidor('mesa:status', { mesaId: 'm-1', numero: 1, status: 'OCUPADA' });

    await waitFor(() => {
      expect(chamadas(fetchFalso, '/api/mesas').length).toBeGreaterThan(mapaAntes);
      expect(chamadas(fetchFalso, `/api/reservas?data=${hoje}`).length).toBeGreaterThan(
        reservasAntes,
      );
    });
  });
});

describe('reservas (UC16, RF24, RF25)', () => {
  it('lista as reservas do dia com telefone formatado e o desfecho das inativas', async () => {
    abrir();

    const lista = await screen.findByRole('list', { name: 'Reservas do dia' });
    const [ana, caio] = within(lista).getAllByRole('listitem');
    expect(ana).toHaveTextContent('Ana Souza');
    expect(ana).toHaveTextContent('Mesa 2, 3 pessoas');
    expect(within(ana!).getByRole('link', { name: '(11) 98765-4321' })).toHaveAttribute(
      'href',
      'tel:11987654321',
    );
    expect(caio).toHaveTextContent('Não compareceu');
    expect(within(caio!).queryByRole('button', { name: 'Cancelar' })).toBeNull();
  });

  it('troca o dia da lista', async () => {
    abrir();
    await screen.findByRole('list', { name: 'Reservas do dia' });

    fireEvent.change(screen.getByLabelText('Dia das reservas'), { target: { value: amanha } });

    expect(await screen.findByText('Nenhuma reserva neste dia.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Hoje' }));
    expect(await screen.findByRole('list', { name: 'Reservas do dia' })).toBeInTheDocument();
  });

  it('cancela depois de confirmar', async () => {
    const fetchFalso = abrir(Perfil.RECEPCAO, {
      'PATCH /api/reservas/r-1/cancelar': { status: 200, corpo: reserva({ status: 'CANCELADA' }) },
    });
    const lista = await screen.findByRole('list', { name: 'Reservas do dia' });

    fireEvent.click(within(lista).getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('group', { name: 'Cancelar a reserva de Ana?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sim, cancelar' }));

    await waitFor(() => expect(chamadas(fetchFalso, '/api/reservas/r-1/cancelar')).toHaveLength(1));
  });

  it('tocar numa mesa abre a reserva com ela escolhida e envia os dados', async () => {
    const fetchFalso = abrir(Perfil.RECEPCAO, {
      'POST /api/reservas': (init) => ({
        status: 201,
        corpo: reserva({ id: 'r-9', ...JSON.parse(String(init?.body)) }),
      }),
    });

    fireEvent.click(await screen.findByRole('button', { name: /^Mesa 3/ }));
    const formulario = screen.getByRole('form', { name: 'Nova reserva' });
    expect(within(formulario).getByRole('combobox', { name: 'Mesa' })).toHaveValue('m-3');

    const campo = (rotulo: string) => within(formulario).getByLabelText(rotulo);
    fireEvent.change(campo('Nome do cliente'), { target: { value: 'Bruno Lima' } });
    fireEvent.change(campo('Telefone'), { target: { value: '(21) 3210-4000' } });
    fireEvent.change(campo('Data'), { target: { value: hoje } });
    fireEvent.change(campo('Hora'), { target: { value: '21:30' } });
    fireEvent.change(campo('Pessoas'), { target: { value: '5' } });
    fireEvent.click(within(formulario).getByRole('button', { name: 'Reservar' }));

    await waitFor(() => expect(screen.queryByRole('form', { name: 'Nova reserva' })).toBeNull());
    const [, init] = chamadas(fetchFalso, '/api/reservas')[0]!;
    expect(JSON.parse(String(init?.body))).toEqual({
      mesaId: 'm-3',
      nomeCliente: 'Bruno Lima',
      telefone: '2132104000',
      dataHora: paraIso(hoje, '21:30'),
      pessoas: 5,
    });
  });

  it('mostra os erros da validação e os da API em cada campo', async () => {
    abrir(Perfil.RECEPCAO, {
      'POST /api/reservas': {
        status: 422,
        corpo: {
          erro: {
            codigo: 'CAPACIDADE_INSUFICIENTE',
            mensagem: 'A mesa 1 comporta 2 pessoas.',
            campos: { pessoas: 'A mesa 1 comporta 2 pessoas.' },
          },
        },
      },
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Nova reserva' }));
    const formulario = screen.getByRole('form', { name: 'Nova reserva' });
    fireEvent.click(within(formulario).getByRole('button', { name: 'Reservar' }));
    expect(within(formulario).getByText('Informe o nome do cliente.')).toBeInTheDocument();
    expect(within(formulario).getByText('Escolha a mesa.')).toBeInTheDocument();
    expect(within(formulario).getByText('Informe a data e a hora.')).toBeInTheDocument();

    fireEvent.change(within(formulario).getByLabelText('Nome do cliente'), {
      target: { value: 'Bruno' },
    });
    fireEvent.change(within(formulario).getByLabelText('Telefone'), {
      target: { value: '11987654321' },
    });
    fireEvent.change(within(formulario).getByLabelText('Hora'), { target: { value: '23:00' } });
    fireEvent.change(within(formulario).getByLabelText('Mesa'), { target: { value: 'm-1' } });
    fireEvent.click(within(formulario).getByRole('button', { name: 'Reservar' }));

    expect(await within(formulario).findByText('A mesa 1 comporta 2 pessoas.')).toBeInTheDocument();
  });

  it('o admin consulta, mas não cria nem cancela (docs/05)', async () => {
    abrir(Perfil.ADMIN);

    const lista = await screen.findByRole('list', { name: 'Reservas do dia' });
    expect(screen.queryByRole('button', { name: 'Nova reserva' })).toBeNull();
    expect(within(lista).queryByRole('button', { name: 'Cancelar' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Mesa 1/ })).toBeNull();
    expect(screen.getByLabelText(/^Mesa 1: Livre/)).toBeInTheDocument();
  });
});
