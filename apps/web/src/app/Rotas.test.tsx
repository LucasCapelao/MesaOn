import { Perfil } from '@mesaon/shared';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { lerToken } from '../lib/sessao';
import { logarComo, renderizarApp, simularApi, usuarioFalso } from '../testes/utilitarios';

describe('rotas públicas', () => {
  it('mostra o login em / sem sessão', async () => {
    renderizarApp('/');
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
  });

  it('abre a página da mesa sem login (RF01)', async () => {
    simularApi({
      'POST /api/mesas/abc/acesso': {
        status: 200,
        corpo: {
          mesa: { numero: 4, status: 'OCUPADA' },
          comanda: { id: 'c', status: 'ABERTA', abertaEm: '' },
        },
      },
      'GET /api/mesas/abc/cardapio': { status: 200, corpo: { mesaNumero: 4, categorias: [] } },
    });
    renderizarApp('/mesa/abc');
    expect(await screen.findByText('Mesa 4')).toBeInTheDocument();
  });

  it('mostra página não encontrada para rota desconhecida', () => {
    renderizarApp('/inexistente');
    expect(screen.getByRole('heading', { name: 'Página não encontrada' })).toBeInTheDocument();
  });
});

describe('rotas protegidas por perfil', () => {
  it.each(['/preparo', '/garcom', '/recepcao', '/admin'])(
    '%s sem sessão vai para o login',
    async (caminho) => {
      renderizarApp(caminho);
      expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    },
  );

  it.each([
    [Perfil.COZINHA, '/preparo', 'Painel de preparo'],
    [Perfil.BAR, '/preparo', 'Painel de preparo'],
    [Perfil.GARCOM, '/garcom', 'Atendimento'],
    [Perfil.RECEPCAO, '/recepcao', 'Mapa de mesas'],
  ])('%s acessa %s', async (perfil, caminho, titulo) => {
    logarComo(usuarioFalso(perfil));
    renderizarApp(caminho);
    expect(await screen.findByRole('heading', { name: titulo })).toBeInTheDocument();
  });

  it.each([
    [Perfil.GARCOM, '/admin', 'Atendimento'],
    [Perfil.COZINHA, '/recepcao', 'Painel de preparo'],
    [Perfil.RECEPCAO, '/garcom', 'Mapa de mesas'],
  ])('%s em %s é levado para a própria tela', async (perfil, caminho, titulo) => {
    logarComo(usuarioFalso(perfil));
    renderizarApp(caminho);
    expect(await screen.findByRole('heading', { name: titulo })).toBeInTheDocument();
  });

  it('ADMIN em /admin abre o cardápio', async () => {
    logarComo(usuarioFalso(Perfil.ADMIN), {
      'GET /api/admin/categorias': { status: 200, corpo: [] },
    });
    renderizarApp('/admin');

    expect(
      await screen.findByText('Cadastre uma categoria para começar o cardápio.'),
    ).toBeInTheDocument();
  });

  it('ADMIN em /admin/usuarios vê a lista de usuários', async () => {
    const admin = usuarioFalso(Perfil.ADMIN, { nome: 'Ana' });
    logarComo(admin, {
      'GET /api/admin/usuarios': {
        status: 200,
        corpo: [admin, usuarioFalso(Perfil.GARCOM, { nome: 'Gabriel', ativo: false })],
      },
    });
    renderizarApp('/admin/usuarios');

    expect(await screen.findByText('2 usuários cadastrados')).toBeInTheDocument();
    expect(screen.getByText('(você)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reativar' })).toBeInTheDocument();
    // O admin não pode desativar a si mesmo: só o outro usuário tem botão de ativação.
    expect(screen.queryByRole('button', { name: 'Desativar' })).not.toBeInTheDocument();
  });

  it('descarta a sessão quando a API recusa o token', async () => {
    logarComo(usuarioFalso(Perfil.GARCOM));
    simularApi({
      'GET /api/auth/me': {
        status: 401,
        corpo: { erro: { codigo: 'NAO_AUTENTICADO', mensagem: 'Sessão expirada.' } },
      },
    });
    renderizarApp('/garcom');

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    expect(lerToken()).toBeNull();
  });
});
