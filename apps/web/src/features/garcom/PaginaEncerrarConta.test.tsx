import { Perfil, type ContaDTO, type PainelGarcomDTO } from '@mesaon/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { logarComo, renderizarApp, usuarioFalso } from '../../testes/utilitarios';

// A câmera não existe no jsdom: o leitor falso "lê" o texto digitado ou simula a falha.
vi.mock('./LeitorQrCode', () => ({
  LeitorQrCode: ({ aoLer, aoFalhar }: { aoLer(t: string): void; aoFalhar(m: string): void }) => (
    <div>
      <input aria-label="QR Code lido" onChange={(e) => aoLer(e.target.value)} />
      <button type="button" onClick={() => aoFalhar('Sem permissão para usar a câmera.')}>
        Negar câmera
      </button>
    </div>
  ),
}));

const TOKEN = '7b0a3c1e-9f2d-4c55-8a10-2f6c1d9e4b77';

const conta = (dados: Partial<ContaDTO> = {}): ContaDTO => ({
  comandaId: 'c-3',
  mesaNumero: 3,
  statusComanda: 'FECHAMENTO_SOLICITADO',
  itens: [
    {
      id: 'i-1',
      nomeProduto: 'Risoto',
      quantidade: 2,
      precoUnitCentavos: 4000,
      totalCentavos: 8000,
      removidos: [],
      adicionais: [],
      status: 'ENTREGUE',
    },
  ],
  subtotalCentavos: 8000,
  taxaServicoPercentual: 10,
  taxaServicoCentavos: 800,
  totalCentavos: 8800,
  itensPendentes: 0,
  ...dados,
});

const painel: PainelGarcomDTO = {
  chamados: [
    {
      id: 'ch-1',
      comandaId: 'c-3',
      mesaNumero: 3,
      tipo: 'FECHAMENTO',
      status: 'ABERTO',
      criadoEm: new Date().toISOString(),
    },
    {
      id: 'ch-2',
      comandaId: 'c-3',
      mesaNumero: 3,
      tipo: 'CHAMADO',
      status: 'ABERTO',
      criadoEm: new Date().toISOString(),
    },
  ],
  itensProntos: [],
  mesasAguardandoLimpeza: [],
};

function abrir(caminho: string, rotas: Parameters<typeof logarComo>[1] = {}) {
  const fetchFalso = logarComo(usuarioFalso(Perfil.GARCOM), {
    [`GET /api/garcom/mesas/${TOKEN}/conta`]: { status: 200, corpo: conta() },
    'GET /api/garcom/comandas/c-3/conta': { status: 200, corpo: conta() },
    'GET /api/garcom/painel': { status: 200, corpo: painel },
    'POST /api/comandas/encerrar': (init) => {
      const corpo = JSON.parse(String(init?.body)) as { formaPagamento: string };
      return {
        status: 200,
        corpo: {
          comandaId: 'c-3',
          mesaNumero: 3,
          formaPagamento: corpo.formaPagamento,
          totalCentavos: 8800,
          encerradaEm: new Date().toISOString(),
        },
      };
    },
    ...rotas,
  });
  renderizarApp(caminho);
  return fetchFalso;
}

const lerQrCode = async (texto: string) =>
  fireEvent.change(await screen.findByLabelText('QR Code lido'), { target: { value: texto } });

const corpoDoEncerramento = (fetchFalso: ReturnType<typeof abrir>) => {
  const chamada = fetchFalso.mock.calls.find(([url]) => url === '/api/comandas/encerrar');
  return chamada && JSON.parse(String(chamada[1]?.body));
};

describe('encerrar conta (UC13, RF20)', () => {
  it('lê o QR Code, mostra o resumo, registra a forma de pagamento e encerra', async () => {
    const fetchFalso = abrir('/garcom/encerrar?comanda=c-3&mesa=3');

    await lerQrCode(`http://localhost:5173/mesa/${TOKEN}`);

    const resumo = await screen.findByRole('region', { name: 'Conta da mesa 3' });
    expect(resumo).toHaveTextContent('2× Risoto');
    expect(resumo).toHaveTextContent('R$ 88,00');
    const encerrar = screen.getByRole('button', { name: 'Encerrar conta de R$ 88,00' });
    expect(encerrar).toBeDisabled(); // falta a forma de pagamento

    fireEvent.click(screen.getByRole('radio', { name: 'Pix' }));
    fireEvent.click(encerrar);

    const feito = await screen.findByRole('status', { name: 'Conta encerrada' });
    expect(feito).toHaveTextContent('Conta da mesa 3 encerrada');
    expect(feito).toHaveTextContent('R$ 88,00 recebidos (Pix)');
    expect(corpoDoEncerramento(fetchFalso)).toEqual({ tokenMesa: TOKEN, formaPagamento: 'PIX' });
  });

  it('recusa QR Code que não é de mesa', async () => {
    abrir('/garcom/encerrar');

    await lerQrCode('https://exemplo.com/promocao');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Este QR Code não é de uma mesa do MesaOn',
    );
    expect(screen.getByLabelText('QR Code lido')).toBeInTheDocument();
  });

  it('avisa quando o QR Code é de outra mesa e pede confirmação (UC13-E2)', async () => {
    abrir('/garcom/encerrar?comanda=c-5&mesa=5');

    await lerQrCode(TOKEN);

    expect(await screen.findByRole('alertdialog')).toHaveTextContent(
      'Você leu o QR Code da mesa 3, mas o pedido de conta é da mesa 5.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Continuar com a mesa 3' }));
    expect(screen.getByRole('region', { name: 'Conta da mesa 3' })).toBeInTheDocument();
  });

  it('sem conseguir ler, usa a mesa do chamado (UC13-A1)', async () => {
    const fetchFalso = abrir('/garcom/encerrar?comanda=c-3&mesa=3');

    fireEvent.click(await screen.findByRole('button', { name: 'Negar câmera' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem permissão para usar a câmera.');
    fireEvent.click(screen.getByRole('button', { name: 'Usar a mesa 3 do chamado' }));

    await screen.findByRole('region', { name: 'Conta da mesa 3' });
    fireEvent.click(screen.getByRole('radio', { name: 'Dinheiro' }));
    fireEvent.click(screen.getByRole('button', { name: /Encerrar conta de/ }));

    await screen.findByRole('status', { name: 'Conta encerrada' });
    expect(corpoDoEncerramento(fetchFalso)).toEqual({
      comandaId: 'c-3',
      formaPagamento: 'DINHEIRO',
    });
  });

  it('sem chamado escolhido, a lista mostra uma entrada por mesa (UC13-A1)', async () => {
    abrir('/garcom/encerrar');

    const lista = await screen.findByRole('list');
    const opcoes = within(lista).getAllByRole('button');
    expect(opcoes).toHaveLength(1);
    expect(opcoes[0]).toHaveTextContent('Mesa 3Pediu a conta');

    fireEvent.click(opcoes[0]!);
    expect(await screen.findByRole('region', { name: 'Conta da mesa 3' })).toBeInTheDocument();
  });

  it('com itens pendentes, lista o que falta com a ação certa e não deixa encerrar (UC13-E1, RN09)', async () => {
    const pendente = (id: string, nome: string, status: 'RECEBIDO' | 'EM_PREPARO' | 'PRONTO') => ({
      id,
      nomeProduto: nome,
      quantidade: 1,
      precoUnitCentavos: 1000,
      totalCentavos: 1000,
      removidos: [],
      adicionais: [],
      status,
    });
    const fetchFalso = abrir('/garcom/encerrar', {
      'GET /api/garcom/comandas/c-3/conta': {
        status: 200,
        corpo: conta({
          itens: [
            pendente('i-a', 'Pudim', 'RECEBIDO'),
            pendente('i-b', 'Risoto', 'EM_PREPARO'),
            pendente('i-c', 'Suco', 'PRONTO'),
          ],
          itensPendentes: 3,
        }),
      },
      'PATCH /api/itens/i-a/cancelar': { status: 200, corpo: {} },
      'PATCH /api/itens/i-c/entregar': { status: 200, corpo: {} },
    });

    fireEvent.click(await screen.findByRole('button', { name: /Mesa 3/ }));

    const secao = await screen.findByRole('region', { name: '3 itens não entregues' });
    const item = (nome: string) => within(secao).getByRole('listitem', { name: nome });
    expect(item('1× Risoto: Em preparo')).toHaveTextContent('Aguarde o preparo');
    fireEvent.click(
      within(item('1× Pudim: Recebido')).getByRole('button', { name: 'Cancelar item' }),
    );
    fireEvent.click(within(item('1× Suco: Pronto')).getByRole('button', { name: 'Entregue' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Pix' }));

    expect(screen.getByRole('button', { name: /Encerrar conta de/ })).toBeDisabled();
    await waitFor(() => {
      const urls = fetchFalso.mock.calls.map(([url]) => url);
      expect(urls).toContain('/api/itens/i-a/cancelar');
      expect(urls).toContain('/api/itens/i-c/entregar');
    });
  });

  it('mostra quando a mesa não tem conta aberta e permite ler outro QR Code', async () => {
    abrir('/garcom/encerrar', {
      [`GET /api/garcom/mesas/${TOKEN}/conta`]: {
        status: 404,
        corpo: {
          erro: { codigo: 'CONTA_NAO_ENCONTRADA', mensagem: 'A mesa 3 não tem conta aberta.' },
        },
      },
    });

    await lerQrCode(TOKEN);

    expect(await screen.findByRole('alert')).toHaveTextContent('A mesa 3 não tem conta aberta.');
    fireEvent.click(screen.getByRole('button', { name: 'Ler outro QR Code' }));
    expect(await screen.findByLabelText('QR Code lido')).toBeInTheDocument();
  });
});
