import { Perfil } from '@mesaon/shared';
import bcrypt from 'bcryptjs';
import { describe, expect, it } from 'vitest';
import { criarUsuarioRepositoryEmMemoria, novoUsuario } from '../../testes/fakes';
import { criarUsuariosService } from './usuarios.service';

const admin = novoUsuario({ nome: 'Ana', email: 'ana@mesaon.local', perfil: Perfil.ADMIN });
const garcom = novoUsuario({
  nome: 'Gabriel',
  email: 'gabriel@mesaon.local',
  perfil: Perfil.GARCOM,
});

function montar() {
  const { repositorio, usuarios } = criarUsuarioRepositoryEmMemoria([admin, garcom]);
  return { service: criarUsuariosService({ usuarioRepository: repositorio }), usuarios };
}

describe('usuariosService (UC19)', () => {
  it('lista os usuários sem o hash da senha', async () => {
    const { service } = montar();

    const lista = await service.listar();

    expect(lista.map((u) => u.nome)).toEqual(['Ana', 'Gabriel']);
    lista.forEach((u) => expect(u).not.toHaveProperty('senhaHash'));
  });

  it('busca por id e falha com USUARIO_NAO_ENCONTRADO', async () => {
    const { service } = montar();

    expect((await service.buscar(garcom.id)).email).toBe('gabriel@mesaon.local');
    await expect(service.buscar('x')).rejects.toMatchObject({
      status: 404,
      codigo: 'USUARIO_NAO_ENCONTRADO',
    });
  });

  describe('criar', () => {
    it('cria o usuário ativo e guarda a senha com hash bcrypt (RNF06)', async () => {
      const { service, usuarios } = montar();

      const criado = await service.criar({
        nome: 'Bruno',
        email: 'bruno@mesaon.local',
        senha: '123456',
        perfil: Perfil.BAR,
      });

      expect(criado).toMatchObject({ nome: 'Bruno', perfil: Perfil.BAR, ativo: true });
      const salvo = usuarios.get(criado.id)!;
      expect(salvo.senhaHash).not.toBe('123456');
      expect(await bcrypt.compare('123456', salvo.senhaHash)).toBe(true);
    });

    it('recusa e-mail já cadastrado com EMAIL_EM_USO', async () => {
      const { service } = montar();

      await expect(
        service.criar({
          nome: 'Outro',
          email: 'ana@mesaon.local',
          senha: '123456',
          perfil: Perfil.BAR,
        }),
      ).rejects.toMatchObject({ status: 409, codigo: 'EMAIL_EM_USO' });
    });
  });

  describe('atualizar', () => {
    it('altera os dados e refaz o hash quando a senha muda', async () => {
      const { service, usuarios } = montar();

      const atualizado = await service.atualizar(
        garcom.id,
        { nome: 'Gabriel Silva', perfil: Perfil.RECEPCAO, senha: 'nova-senha' },
        admin.id,
      );

      expect(atualizado).toMatchObject({ nome: 'Gabriel Silva', perfil: Perfil.RECEPCAO });
      expect(await bcrypt.compare('nova-senha', usuarios.get(garcom.id)!.senhaHash)).toBe(true);
    });

    it('permite manter o próprio e-mail', async () => {
      const { service } = montar();

      await expect(
        service.atualizar(garcom.id, { email: 'gabriel@mesaon.local' }, admin.id),
      ).resolves.toMatchObject({ email: 'gabriel@mesaon.local' });
    });

    it('recusa e-mail de outro usuário', async () => {
      const { service } = montar();

      await expect(
        service.atualizar(garcom.id, { email: 'ana@mesaon.local' }, admin.id),
      ).rejects.toMatchObject({ codigo: 'EMAIL_EM_USO' });
    });

    it('falha com USUARIO_NAO_ENCONTRADO', async () => {
      const { service } = montar();

      await expect(service.atualizar('x', { nome: 'X' }, admin.id)).rejects.toMatchObject({
        status: 404,
      });
    });

    it('impede o admin de se desativar', async () => {
      const { service } = montar();

      await expect(service.atualizar(admin.id, { ativo: false }, admin.id)).rejects.toMatchObject({
        status: 422,
        codigo: 'OPERACAO_NAO_PERMITIDA',
      });
    });

    it('impede o admin de remover o próprio perfil ADMIN', async () => {
      const { service } = montar();

      await expect(
        service.atualizar(admin.id, { perfil: Perfil.GARCOM }, admin.id),
      ).rejects.toMatchObject({ codigo: 'OPERACAO_NAO_PERMITIDA' });
    });

    it('permite o admin alterar o próprio nome mantendo o perfil', async () => {
      const { service } = montar();

      await expect(
        service.atualizar(admin.id, { nome: 'Ana Souza', perfil: Perfil.ADMIN }, admin.id),
      ).resolves.toMatchObject({ nome: 'Ana Souza' });
    });
  });

  describe('desativar', () => {
    it('desativa sem apagar o registro', async () => {
      const { service, usuarios } = montar();

      await service.desativar(garcom.id, admin.id);

      expect(usuarios.get(garcom.id)?.ativo).toBe(false);
    });

    it('impede o admin de desativar a si mesmo', async () => {
      const { service } = montar();

      await expect(service.desativar(admin.id, admin.id)).rejects.toMatchObject({
        codigo: 'OPERACAO_NAO_PERMITIDA',
      });
    });

    it('falha com USUARIO_NAO_ENCONTRADO', async () => {
      const { service } = montar();

      await expect(service.desativar('x', admin.id)).rejects.toMatchObject({ status: 404 });
    });
  });
});
