import { Perfil, type MesaDTO } from '@mesaon/shared';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { logarComo, renderizarApp, usuarioFalso } from '../../../testes/utilitarios';

const mesa = (numero: number, dados: Partial<MesaDTO> = {}): MesaDTO => ({
  id: `m-${numero}`,
  numero,
  capacidade: 4,
  token: `token-${numero}`,
  status: 'LIVRE',
  ativa: true,
  urlAcesso: `http://localhost:5173/mesa/token-${numero}`,
  ...dados,
});

const mesas = [mesa(1), mesa(2, { status: 'OCUPADA' }), mesa(3, { ativa: false })];
const svg = '<svg xmlns="http://www.w3.org/2000/svg"></svg>';

function abrir(caminho = '/admin/mesas', rotasExtras = {}) {
  const fetchFalso = logarComo(usuarioFalso(Perfil.ADMIN), {
    'GET /api/admin/mesas': { status: 200, corpo: mesas },
    'GET /api/admin/mesas/m-1/qrcode?formato=svg': { status: 200, corpo: svg },
    'GET /api/admin/mesas/m-2/qrcode?formato=svg': { status: 200, corpo: svg },
    ...rotasExtras,
  });
  renderizarApp(caminho);
  return fetchFalso;
}

describe('PaginaMesas (UC18)', () => {
  it('lista as mesas com status e situação', async () => {
    abrir();

    expect(await screen.findByText('2 mesas ativas de 3')).toBeInTheDocument();
    expect(screen.getByText('Ocupada')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reativar' })).toBeInTheDocument();
  });

  it('mostra o QR Code e o link de acesso da mesa', async () => {
    abrir();
    await screen.findByText('2 mesas ativas de 3');

    fireEvent.click(screen.getAllByRole('button', { name: 'QR Code' })[0]!);

    const painel = screen.getByRole('region', { name: 'QR Code da mesa 1' });
    expect(within(painel).getByText('http://localhost:5173/mesa/token-1')).toBeInTheDocument();
    expect(await within(painel).findByRole('img', { name: 'QR Code da mesa 1' })).toHaveAttribute(
      'src',
      expect.stringContaining('data:image/svg+xml'),
    );
  });

  it('cria mesa sugerindo o próximo número', async () => {
    const fetchFalso = abrir('/admin/mesas', {
      'POST /api/admin/mesas': { status: 201, corpo: mesa(4) },
    });
    await screen.findByText('2 mesas ativas de 3');

    fireEvent.click(screen.getByRole('button', { name: 'Nova mesa' }));
    expect(screen.getByLabelText('Número')).toHaveValue(4);
    fireEvent.change(screen.getByLabelText('Capacidade (lugares)'), { target: { value: '6' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await screen.findByRole('button', { name: 'Nova mesa' });
    const chamada = fetchFalso.mock.calls.find(([, init]) => init?.method === 'POST')!;
    expect(JSON.parse(chamada[1]!.body as string)).toEqual({ numero: 4, capacidade: 6 });
  });

  it('mostra o erro da API ao desativar mesa em uso', async () => {
    abrir('/admin/mesas', {
      'DELETE /api/admin/mesas/m-2': {
        status: 409,
        corpo: { erro: { codigo: 'MESA_EM_USO', mensagem: 'A mesa 2 não está livre.' } },
      },
    });
    await screen.findByText('2 mesas ativas de 3');

    fireEvent.click(screen.getAllByRole('button', { name: 'Desativar' })[1]!);
    const confirmacao = screen.getByRole('group', { name: 'Desativar a mesa 2?' });
    fireEvent.click(within(confirmacao).getByRole('button', { name: 'Desativar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('A mesa 2 não está livre.');
  });

  it('página de impressão tem um cartão por mesa ativa', async () => {
    abrir('/admin/mesas/imprimir');

    expect(await screen.findByText('Mesa 1')).toBeInTheDocument();
    expect(screen.getByText('Mesa 2')).toBeInTheDocument();
    expect(screen.queryByText('Mesa 3')).not.toBeInTheDocument();
    expect(await screen.findAllByRole('img', { name: /QR Code da mesa/ })).toHaveLength(2);
  });
});
