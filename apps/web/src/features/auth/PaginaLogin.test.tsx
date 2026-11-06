import { Perfil } from '@mesaon/shared';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { lerToken } from '../../lib/sessao';
import { renderizarApp, simularApi, usuarioFalso } from '../../testes/utilitarios';

function preencherEEnviar(email: string, senha: string) {
  fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: senha } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
}

describe('PaginaLogin (UC20)', () => {
  it('entra e redireciona para a tela do perfil', async () => {
    const garcom = usuarioFalso(Perfil.GARCOM);
    const fetchFalso = simularApi({
      'POST /api/auth/login': { status: 200, corpo: { token: 'jwt-novo', usuario: garcom } },
    });
    renderizarApp('/login');

    preencherEEnviar('garcom@mesaon.local', '123456');

    expect(await screen.findByRole('heading', { name: 'Atendimento' })).toBeInTheDocument();
    expect(lerToken()).toBe('jwt-novo');
    expect(screen.getByText(garcom.nome)).toBeInTheDocument();
    const [, init] = fetchFalso.mock.calls[0]!;
    expect(JSON.parse(init!.body as string)).toEqual({
      email: 'garcom@mesaon.local',
      senha: '123456',
    });
  });

  it('volta para a página pedida antes do login quando o perfil tem acesso', async () => {
    simularApi({
      'POST /api/auth/login': {
        status: 200,
        corpo: { token: 't', usuario: usuarioFalso(Perfil.ADMIN) },
      },
      'GET /api/admin/usuarios': { status: 200, corpo: [] },
    });
    renderizarApp('/recepcao');
    await screen.findByRole('heading', { name: 'Entrar' });

    preencherEEnviar('admin@mesaon.local', '123456');

    expect(await screen.findByRole('heading', { name: 'Mapa de mesas' })).toBeInTheDocument();
  });

  it('mostra a mensagem da API quando as credenciais são inválidas', async () => {
    simularApi({
      'POST /api/auth/login': {
        status: 401,
        corpo: {
          erro: { codigo: 'CREDENCIAIS_INVALIDAS', mensagem: 'E-mail ou senha inválidos.' },
        },
      },
    });
    renderizarApp('/login');

    preencherEEnviar('garcom@mesaon.local', 'errada');

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha inválidos.');
    expect(lerToken()).toBeNull();
  });

  it('valida os campos antes de chamar a API', async () => {
    const fetchFalso = simularApi({});
    renderizarApp('/login');

    preencherEEnviar('nao-e-email', '');

    expect(await screen.findByText('Informe um e-mail válido.')).toBeInTheDocument();
    expect(screen.getByText('Informe a senha.')).toBeInTheDocument();
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});
