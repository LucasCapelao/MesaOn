import { Perfil } from '@mesaon/shared';
import { describe, expect, it } from 'vitest';
import { destinoAposLogin } from './destinos';

describe('destinoAposLogin', () => {
  it.each([
    [Perfil.ADMIN, '/admin'],
    [Perfil.GARCOM, '/garcom'],
    [Perfil.COZINHA, '/preparo'],
    [Perfil.BAR, '/preparo'],
    [Perfil.RECEPCAO, '/recepcao'],
  ])('%s vai para %s por padrão', (perfil, destino) => {
    expect(destinoAposLogin(perfil)).toBe(destino);
  });

  it('respeita a página pedida se o perfil tiver acesso', () => {
    expect(destinoAposLogin(Perfil.ADMIN, '/preparo')).toBe('/preparo');
  });

  it('ignora a página pedida se o perfil não tiver acesso', () => {
    expect(destinoAposLogin(Perfil.GARCOM, '/admin/usuarios')).toBe('/garcom');
    expect(destinoAposLogin(Perfil.GARCOM, '/qualquer')).toBe('/garcom');
  });
});
