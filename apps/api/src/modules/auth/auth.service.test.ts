import { Perfil } from '@mesaon/shared';
import { describe, expect, it } from 'vitest';
import { NaoAutorizado } from '../../errors';
import {
  SENHA_TESTE,
  criarUsuarioRepositoryEmMemoria,
  novoUsuario,
  tokensTeste,
} from '../../testes/fakes';
import { criarAuthService } from './auth.service';
import { criarServicoTokens } from './tokens';

function montar(usuarios = [novoUsuario({ email: 'ana@mesaon.local', perfil: Perfil.ADMIN })]) {
  const { repositorio } = criarUsuarioRepositoryEmMemoria(usuarios);
  return {
    service: criarAuthService({ usuarioRepository: repositorio, tokens: tokensTeste }),
    repositorio,
    usuario: usuarios[0]!,
  };
}

describe('authService.login (UC20)', () => {
  it('devolve token com sub e perfil e o usuário sem o hash da senha', async () => {
    const { service, usuario } = montar();

    const resposta = await service.login({ email: 'ana@mesaon.local', senha: SENHA_TESTE });

    expect(await tokensTeste.verificar(resposta.token)).toEqual({
      sub: usuario.id,
      perfil: Perfil.ADMIN,
    });
    expect(resposta.usuario).toEqual({
      id: usuario.id,
      nome: usuario.nome,
      email: 'ana@mesaon.local',
      perfil: Perfil.ADMIN,
      ativo: true,
      criadoEm: '2026-01-01T12:00:00.000Z',
    });
    expect(resposta.usuario).not.toHaveProperty('senhaHash');
  });

  it.each([
    ['e-mail inexistente', 'ninguem@mesaon.local', SENHA_TESTE],
    ['senha errada', 'ana@mesaon.local', 'outra-senha'],
  ])('recusa %s com CREDENCIAIS_INVALIDAS', async (_caso, email, senha) => {
    const { service } = montar();

    await expect(service.login({ email, senha })).rejects.toMatchObject({
      status: 401,
      codigo: 'CREDENCIAIS_INVALIDAS',
    });
  });

  it('recusa usuário inativo mesmo com a senha certa', async () => {
    const { service } = montar([novoUsuario({ email: 'ana@mesaon.local', ativo: false })]);

    await expect(
      service.login({ email: 'ana@mesaon.local', senha: SENHA_TESTE }),
    ).rejects.toMatchObject({
      codigo: 'CREDENCIAIS_INVALIDAS',
    });
  });
});

describe('authService.validarToken', () => {
  it('devolve o usuário com o perfil atual do banco', async () => {
    const { service, repositorio, usuario } = montar();
    const { token } = await service.login({ email: 'ana@mesaon.local', senha: SENHA_TESTE });
    await repositorio.atualizar(usuario.id, { perfil: Perfil.RECEPCAO });

    expect(await service.validarToken(token)).toEqual({
      id: usuario.id,
      nome: usuario.nome,
      perfil: Perfil.RECEPCAO,
    });
  });

  it('recusa token de usuário desativado depois do login', async () => {
    const { service, repositorio, usuario } = montar();
    const { token } = await service.login({ email: 'ana@mesaon.local', senha: SENHA_TESTE });
    await repositorio.atualizar(usuario.id, { ativo: false });

    await expect(service.validarToken(token)).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' });
  });

  it('recusa token malformado', async () => {
    const { service } = montar();

    await expect(service.validarToken('abc.def.ghi')).rejects.toBeInstanceOf(NaoAutorizado);
  });

  it('recusa token assinado com outro segredo', async () => {
    const { service, usuario } = montar();
    const tokenFalso = await criarServicoTokens('outro-segredo', '1h').gerar({
      sub: usuario.id,
      perfil: Perfil.ADMIN,
    });

    await expect(service.validarToken(tokenFalso)).rejects.toMatchObject({
      codigo: 'NAO_AUTENTICADO',
    });
  });

  it('recusa token expirado', async () => {
    const { service, usuario } = montar();
    const tokenExpirado = await criarServicoTokens('segredo-de-teste', '-1s').gerar({
      sub: usuario.id,
      perfil: Perfil.ADMIN,
    });

    await expect(service.validarToken(tokenExpirado)).rejects.toMatchObject({
      codigo: 'NAO_AUTENTICADO',
    });
  });
});

describe('authService.usuarioAtual', () => {
  it('devolve o DTO do usuário', async () => {
    const { service, usuario } = montar();

    expect(await service.usuarioAtual(usuario.id)).toMatchObject({
      id: usuario.id,
      email: 'ana@mesaon.local',
    });
  });

  it('falha com USUARIO_NAO_ENCONTRADO', async () => {
    const { service } = montar();

    await expect(service.usuarioAtual('inexistente')).rejects.toMatchObject({
      status: 404,
      codigo: 'USUARIO_NAO_ENCONTRADO',
    });
  });
});
