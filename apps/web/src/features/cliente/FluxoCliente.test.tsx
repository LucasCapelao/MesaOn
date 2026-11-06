import type { CardapioDTO, PedidoDTO } from '@mesaon/shared';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderizarApp, simularApi } from '../../testes/utilitarios';

const cardapio: CardapioDTO = {
  mesaNumero: 7,
  categorias: [
    {
      id: 'c-pratos',
      nome: 'Pratos',
      produtos: [
        {
          id: 'p-hamb',
          nome: 'Hambúrguer',
          descricao: 'Blend da casa.',
          fotoUrl: null,
          precoCentavos: 4290,
          setorPreparo: 'COZINHA',
          disponivel: true,
          ingredientes: [
            { id: 'i-1', nome: 'Picles', removivel: true },
            { id: 'i-2', nome: 'Pão', removivel: false },
          ],
          adicionais: [{ id: 'a-bacon', nome: 'Bacon', precoCentavos: 700 }],
        },
        {
          id: 'p-pudim',
          nome: 'Pudim',
          descricao: null,
          fotoUrl: null,
          precoCentavos: 1690,
          setorPreparo: 'COZINHA',
          disponivel: false,
          ingredientes: [],
          adicionais: [],
        },
      ],
    },
    {
      id: 'c-bebidas',
      nome: 'Bebidas',
      produtos: [
        {
          id: 'p-suco',
          nome: 'Suco',
          descricao: null,
          fotoUrl: null,
          precoCentavos: 1190,
          setorPreparo: 'BAR',
          disponivel: true,
          ingredientes: [],
          adicionais: [],
        },
      ],
    },
  ],
};

const acesso = (status = 'ABERTA') => ({
  status: 200,
  corpo: { mesa: { numero: 7, status: 'OCUPADA' }, comanda: { id: 'cmd', status, abertaEm: '' } },
});

function abrirMesa(rotas: Parameters<typeof simularApi>[0] = {}, caminho = '/mesa/tk') {
  const fetchFalso = simularApi({
    'POST /api/mesas/tk/acesso': acesso(),
    'GET /api/mesas/tk/cardapio': { status: 200, corpo: cardapio },
    'GET /api/mesas/tk/pedidos': { status: 200, corpo: [] },
    ...rotas,
  });
  renderizarApp(caminho);
  return fetchFalso;
}

const erro = (
  status: number,
  codigo: string,
  mensagem: string,
  campos?: Record<string, string>,
) => ({
  status,
  corpo: { erro: { codigo, mensagem, ...(campos && { campos }) } },
});

async function adicionarHamburguerPersonalizado() {
  fireEvent.click(await screen.findByRole('link', { name: /Hambúrguer/ }));
  fireEvent.click(await screen.findByRole('button', { name: 'Personalizar' }));
  fireEvent.click(screen.getByLabelText('Sem picles'));
  fireEvent.click(screen.getByLabelText(/Bacon/));
  fireEvent.change(screen.getByLabelText('Observação'), { target: { value: 'ao ponto' } });
  fireEvent.click(screen.getByRole('button', { name: 'Aumentar quantidade' }));
  fireEvent.click(screen.getByRole('button', { name: /Adicionar ao carrinho/ }));
}

async function adicionarSuco() {
  fireEvent.click(await screen.findByRole('link', { name: /Suco/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Adicionar ao carrinho/ }));
}

describe('acesso à mesa (UC01)', () => {
  it('QR Code inválido (E1)', async () => {
    abrirMesa({
      'POST /api/mesas/tk/acesso': erro(
        404,
        'MESA_NAO_ENCONTRADA',
        'QR Code inválido. Chame um atendente.',
      ),
    });

    expect(await screen.findByRole('heading', { name: 'QR Code inválido' })).toBeInTheDocument();
  });

  it('mesa em limpeza (E2)', async () => {
    abrirMesa({
      'POST /api/mesas/tk/acesso': erro(409, 'MESA_EM_LIMPEZA', 'Esta mesa está sendo preparada.'),
    });

    expect(await screen.findByRole('heading', { name: 'Mesa em preparação' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  });

  it('mesa reservada pede o nome e entra quando confere (A2)', async () => {
    const fetchFalso = abrirMesa({
      'POST /api/mesas/tk/acesso': (init) =>
        JSON.parse(init!.body as string).nomeReserva === 'João'
          ? acesso()
          : erro(409, 'MESA_RESERVADA', 'Esta mesa está reservada. Informe o nome da reserva.'),
    });

    fireEvent.change(await screen.findByLabelText('Nome da reserva'), {
      target: { value: 'João' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));

    expect(await screen.findByText('Mesa 7')).toBeInTheDocument();
    const corpos = fetchFalso.mock.calls
      .filter(([url]) => url.endsWith('/acesso'))
      .map(([, init]) => JSON.parse(init!.body as string));
    expect(corpos).toEqual([{}, { nomeReserva: 'João' }]);
  });
});

describe('cardápio (UC02)', () => {
  it('mostra categorias, preços em reais e itens indisponíveis', async () => {
    abrirMesa();

    expect(await screen.findByRole('heading', { name: 'Pratos' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Categorias' })).toHaveTextContent(
      'PratosBebidas',
    );
    expect(screen.getByRole('link', { name: 'Hambúrguer, R$ 42,90' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pudim, R$ 16,90, indisponível' })).toBeInTheDocument();
  });

  it('item indisponível não pode ir para o carrinho', async () => {
    abrirMesa();

    fireEvent.click(await screen.findByRole('link', { name: /Pudim/ }));

    expect(await screen.findByText('Este item está indisponível no momento.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Adicionar ao carrinho/ })).not.toBeInTheDocument();
  });

  it('com a conta em fechamento, avisa e não deixa adicionar (RN04)', async () => {
    abrirMesa({ 'POST /api/mesas/tk/acesso': acesso('FECHAMENTO_SOLICITADO') });

    expect(await screen.findByText(/A conta desta mesa está em fechamento/)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('link', { name: /Suco/ }));
    expect(await screen.findByRole('heading', { name: 'Suco' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Adicionar ao carrinho/ })).not.toBeInTheDocument();
  });
});

describe('pedido (UC03, UC04)', () => {
  it('personaliza, calcula o preço com adicionais e envia o pedido', async () => {
    const pedidoCriado: PedidoDTO = { id: 'ped', criadoEm: '2026-11-06T20:30:00Z', itens: [] };
    const fetchFalso = abrirMesa({
      'POST /api/mesas/tk/pedidos': { status: 201, corpo: pedidoCriado },
    });

    await adicionarHamburguerPersonalizado();

    // (42,90 + 7,00) × 2
    const barra = await screen.findByRole('link', { name: /Ver carrinho/ });
    expect(barra).toHaveTextContent('(2 itens)');
    expect(barra).toHaveTextContent('R$ 99,80');

    fireEvent.click(barra);
    expect(await screen.findByText('sem picles, com bacon')).toBeInTheDocument();
    expect(screen.getByText('“ao ponto”')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));

    expect(await screen.findByText(/Pedido enviado/)).toBeInTheDocument();
    const [, init] = fetchFalso.mock.calls.find(
      ([url, i]) => url.endsWith('/pedidos') && i?.method === 'POST',
    )!;
    expect(JSON.parse(init!.body as string)).toEqual({
      itens: [
        {
          produtoId: 'p-hamb',
          quantidade: 2,
          removidos: ['Picles'],
          adicionaisIds: ['a-bacon'],
          observacao: 'ao ponto',
        },
      ],
    });
  });

  it('altera quantidade e remove item no carrinho (A1)', async () => {
    abrirMesa();
    await adicionarSuco();
    fireEvent.click(await screen.findByRole('link', { name: /Ver carrinho/ }));

    const linha = within(await screen.findByRole('group', { name: 'Quantidade de Suco' }));
    fireEvent.click(linha.getByRole('button', { name: 'Aumentar quantidade' }));
    expect(screen.getByText('Subtotal').nextSibling).toHaveTextContent('R$ 23,80');

    fireEvent.click(screen.getByRole('button', { name: 'Remover' }));
    expect(screen.getByText('Seu carrinho está vazio.')).toBeInTheDocument();
  });

  it('tira do carrinho o item que ficou indisponível e mantém os demais (E2)', async () => {
    abrirMesa({
      'POST /api/mesas/tk/pedidos': erro(
        422,
        'ITEM_INDISPONIVEL',
        'Suco está indisponível no momento.',
        {
          'itens.1.produtoId': 'Suco está indisponível no momento.',
        },
      ),
    });
    await adicionarHamburguerPersonalizado();
    await adicionarSuco();
    fireEvent.click(await screen.findByRole('link', { name: /Ver carrinho/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Enviar pedido' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Suco está indisponível no momento.',
    );
    expect(screen.getByText('Hambúrguer')).toBeInTheDocument();
    expect(screen.queryByText('Suco')).not.toBeInTheDocument();
  });

  it('mantém o carrinho quando a conexão falha (E3)', async () => {
    abrirMesa();
    await adicionarSuco();
    fireEvent.click(await screen.findByRole('link', { name: /Ver carrinho/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Enviar pedido' })); // rota não simulada = falha de rede

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível enviar o pedido');
    expect(screen.getByText('Suco')).toBeInTheDocument();
  });

  it('recusa com a conta em fechamento (E1)', async () => {
    abrirMesa({
      'POST /api/mesas/tk/pedidos': erro(
        409,
        'PEDIDO_NAO_PERMITIDO',
        'A conta desta mesa está em fechamento.',
      ),
    });
    await adicionarSuco();
    fireEvent.click(await screen.findByRole('link', { name: /Ver carrinho/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Enviar pedido' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A conta desta mesa está em fechamento.',
    );
  });
});

describe('meus pedidos (UC05)', () => {
  it('lista os itens com o status de cada um', async () => {
    const pedidos: PedidoDTO[] = [
      {
        id: 'ped-1',
        criadoEm: '2026-11-06T20:30:00Z',
        itens: [
          {
            id: 'it-1',
            produtoId: 'p-hamb',
            nomeProduto: 'Hambúrguer',
            setorPreparo: 'COZINHA',
            quantidade: 2,
            precoUnitCentavos: 4990,
            removidos: ['Picles'],
            adicionais: [{ nome: 'Bacon', precoCentavos: 700 }],
            observacao: null,
            status: 'EM_PREPARO',
            atualizadoEm: '2026-11-06T20:35:00Z',
          },
        ],
      },
    ];
    abrirMesa({ 'GET /api/mesas/tk/pedidos': { status: 200, corpo: pedidos } }, '/mesa/tk/pedidos');

    expect(await screen.findByText('2× Hambúrguer')).toBeInTheDocument();
    expect(screen.getByText('sem picles, com bacon')).toBeInTheDocument();
    expect(screen.getByText('Em preparo')).toBeInTheDocument();
  });
});
