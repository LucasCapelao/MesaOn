import { Perfil, type FilaPreparoDTO, type ItemPreparoDTO } from '@mesaon/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { eventoDoServidor } from '../../testes/socketFalso';
import { logarComo, renderizarApp, usuarioFalso } from '../../testes/utilitarios';

const minutosAtras = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

const item = (dados: Partial<ItemPreparoDTO>): ItemPreparoDTO => ({
  id: 'i',
  pedidoId: 'p',
  mesaNumero: 1,
  nomeProduto: 'Risoto',
  setorPreparo: 'COZINHA',
  quantidade: 1,
  removidos: [],
  adicionais: [],
  observacao: null,
  status: 'RECEBIDO',
  criadoEm: minutosAtras(3),
  atualizadoEm: minutosAtras(3),
  ...dados,
});

const filaCozinha: FilaPreparoDTO = {
  limiteAtrasoMinutos: 20,
  itens: [
    item({
      id: 'i-1',
      mesaNumero: 4,
      nomeProduto: 'Hambúrguer',
      quantidade: 2,
      removidos: ['Picles'],
      adicionais: ['Bacon'],
      observacao: 'ao ponto',
      criadoEm: minutosAtras(25),
    }),
    item({ id: 'i-2', mesaNumero: 9, status: 'EM_PREPARO' }),
    item({
      id: 'i-3',
      mesaNumero: 2,
      nomeProduto: 'Pudim',
      status: 'PRONTO',
      criadoEm: minutosAtras(40),
    }),
  ],
};

function abrir(perfil: Perfil = Perfil.COZINHA, rotas: Parameters<typeof logarComo>[1] = {}) {
  const fetchFalso = logarComo(usuarioFalso(perfil), {
    'GET /api/preparo/itens?setor=COZINHA': { status: 200, corpo: filaCozinha },
    'GET /api/preparo/itens?setor=BAR': {
      status: 200,
      corpo: { limiteAtrasoMinutos: 20, itens: [] },
    },
    ...rotas,
  });
  renderizarApp('/preparo');
  return fetchFalso;
}

const coluna = (nome: string) =>
  within(screen.getByRole('region', { name: new RegExp(`^${nome}`) }));

describe('PaginaPreparo (UC09)', () => {
  it('mostra os itens do setor em colunas, com personalização e observação (RF12, RF13)', async () => {
    abrir();

    expect(
      await screen.findByRole('article', { name: /Mesa 4: 2× Hambúrguer/ }),
    ).toBeInTheDocument();
    expect(coluna('Recebido').getByText('Sem picles')).toBeInTheDocument();
    expect(coluna('Recebido').getByText('Com bacon')).toBeInTheDocument();
    expect(coluna('Recebido').getByText('ao ponto')).toBeInTheDocument();
    expect(coluna('Em preparo').getByRole('button', { name: 'Pronto' })).toBeInTheDocument();
    expect(coluna('Pronto').getByText('Aguardando o garçom')).toBeInTheDocument();
  });

  it('destaca só os itens ainda não prontos acima do limite (RF15)', async () => {
    abrir();

    expect(await screen.findByRole('article', { name: /Hambúrguer, atrasado/ })).toHaveTextContent(
      'Atrasado: 25 min',
    );
    expect(screen.getByRole('article', { name: 'Mesa 2: 1× Pudim' })).toHaveTextContent(
      'há 40 min',
    );
  });

  it('inicia o preparo de um item (RF14)', async () => {
    const fetchFalso = abrir(Perfil.COZINHA, {
      'PATCH /api/itens/i-1/status': {
        status: 200,
        corpo: item({ id: 'i-1', status: 'EM_PREPARO' }),
      },
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Iniciar preparo' }));

    await waitFor(() =>
      expect(fetchFalso).toHaveBeenCalledWith(
        '/api/itens/i-1/status',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ status: 'EM_PREPARO' }),
        }),
      ),
    );
  });

  it('avisa quando o item foi alterado em outro terminal (UC09-E1)', async () => {
    abrir(Perfil.COZINHA, {
      'PATCH /api/itens/i-1/status': {
        status: 409,
        corpo: {
          erro: {
            codigo: 'TRANSICAO_INVALIDA',
            mensagem: 'Este item acabou de ser alterado em outro terminal.',
          },
        },
      },
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Iniciar preparo' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('alterado em outro terminal');
  });

  it('a aba do outro setor é só consulta (UC09-A1)', async () => {
    abrir(Perfil.BAR);

    expect(await screen.findByRole('tab', { name: 'Bar', selected: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Cozinha' }));

    expect(await screen.findByText('Somente consulta')).toBeInTheDocument();
    expect(await screen.findByRole('article', { name: /Hambúrguer/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Iniciar preparo' })).not.toBeInTheDocument();
  });

  it('recarrega a fila quando chega um pedido novo (UC09, passo 3)', async () => {
    const fetchFalso = abrir();
    await screen.findByRole('article', { name: /Hambúrguer/ });
    const antes = fetchFalso.mock.calls.filter(([url]) => url.includes('/preparo/itens')).length;

    eventoDoServidor('pedido:criado', { pedidoId: 'novo', mesaNumero: 5, criadoEm: '', itens: [] });

    await waitFor(() =>
      expect(
        fetchFalso.mock.calls.filter(([url]) => url.includes('/preparo/itens')).length,
      ).toBeGreaterThan(antes),
    );
  });
});
