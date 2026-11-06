import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { eventoDoServidor } from '../../testes/socketFalso';
import { renderizarApp, simularApi } from '../../testes/utilitarios';

function abrir(
  chamado = {
    status: 201,
    corpo: { id: 'ch-1', mesaNumero: 7, tipo: 'CHAMADO', status: 'ABERTO', criadoEm: '' },
  },
) {
  const fetchFalso = simularApi({
    'POST /api/mesas/tk/acesso': {
      status: 200,
      corpo: {
        mesa: { numero: 7, status: 'OCUPADA' },
        comanda: { id: 'c', status: 'ABERTA', abertaEm: '' },
      },
    },
    'GET /api/mesas/tk/cardapio': { status: 200, corpo: { mesaNumero: 7, categorias: [] } },
    'POST /api/mesas/tk/chamados': chamado,
  });
  renderizarApp('/mesa/tk');
  return fetchFalso;
}

describe('chamar garçom (UC06, RF09)', () => {
  it('chama, mostra o aviso e libera de novo quando o garçom atende', async () => {
    abrir();

    fireEvent.click(await screen.findByRole('button', { name: 'Chamar garçom' }));

    expect(
      await screen.findByText('Garçom chamado. Ele já vai até a sua mesa.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Garçom chamado' })).toBeDisabled();

    eventoDoServidor('chamado:atendido', { chamadoId: 'ch-1' });

    expect(await screen.findByRole('button', { name: 'Chamar garçom' })).toBeEnabled();
    expect(screen.queryByText(/Garçom chamado\./)).not.toBeInTheDocument();
  });

  it('ignora o atendimento de outro chamado', async () => {
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Chamar garçom' }));
    await screen.findByText(/Garçom chamado\./);

    eventoDoServidor('chamado:atendido', { chamadoId: 'outro' });

    expect(screen.getByRole('button', { name: 'Garçom chamado' })).toBeDisabled();
  });

  it('mostra o erro da API', async () => {
    abrir({
      status: 409,
      corpo: {
        erro: { codigo: 'CHAMADO_NAO_PERMITIDO', mensagem: 'Não há comanda aberta nesta mesa.' },
      },
    } as never);

    fireEvent.click(await screen.findByRole('button', { name: 'Chamar garçom' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Não há comanda aberta nesta mesa.');
  });
});
