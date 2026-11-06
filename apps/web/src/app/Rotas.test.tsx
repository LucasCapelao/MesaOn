import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { Rotas } from './Rotas';

function renderizarEm(caminho: string) {
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <Rotas />
    </MemoryRouter>,
  );
}

describe('Rotas por perfil', () => {
  it.each([
    ['/login', 'Entrar'],
    ['/mesa/abc', 'Cardápio'],
    ['/preparo', 'Painel de preparo'],
    ['/garcom', 'Atendimento'],
    ['/recepcao', 'Mapa de mesas'],
    ['/admin', 'Administração'],
  ])('%s mostra "%s"', (caminho, titulo) => {
    renderizarEm(caminho);
    expect(screen.getByRole('heading', { name: titulo })).toBeInTheDocument();
  });

  it('redireciona / para o login', () => {
    renderizarEm('/');
    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
  });

  it('mostra página não encontrada para rota desconhecida', () => {
    renderizarEm('/inexistente');
    expect(screen.getByRole('heading', { name: 'Página não encontrada' })).toBeInTheDocument();
  });
});
