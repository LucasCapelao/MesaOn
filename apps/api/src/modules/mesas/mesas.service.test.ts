import { StatusMesa } from '@mesaon/shared';
import { describe, expect, it } from 'vitest';
import { criarRepositoriosEmMemoria } from '../../testes/fakes';
import { novaMesa } from '../../testes/mesasEmMemoria';
import { criarMesasService } from './mesas.service';

function montar() {
  const dados = criarRepositoriosEmMemoria({
    mesas: [
      novaMesa({ numero: 1, token: 'token-1' }),
      novaMesa({ numero: 2, token: 'token-2', status: StatusMesa.OCUPADA }),
    ],
  });
  let contador = 0;
  const service = criarMesasService({
    ...dados.repositorios,
    urlWeb: 'http://mesaon.local/',
    gerarToken: () => `token-novo-${++contador}`,
  });
  return { service, mesas: dados.mesas };
}

describe('mesasService (UC18, RF29)', () => {
  it('lista com a URL de acesso que vai no QR Code', async () => {
    const { service } = montar();

    const [mesa1] = await service.listar();

    expect(mesa1).toMatchObject({ numero: 1, urlAcesso: 'http://mesaon.local/mesa/token-1' });
  });

  it('cria mesa livre e ativa', async () => {
    const { service } = montar();

    const mesa = await service.criar({ numero: 3, capacidade: 6 });

    expect(mesa).toMatchObject({ numero: 3, capacidade: 6, status: 'LIVRE', ativa: true });
  });

  it('recusa número repetido com NUMERO_MESA_EM_USO', async () => {
    const { service } = montar();

    await expect(service.criar({ numero: 1, capacidade: 2 })).rejects.toMatchObject({
      status: 409,
      codigo: 'NUMERO_MESA_EM_USO',
    });
    await expect(service.atualizar('mesa-2', { numero: 1 })).rejects.toMatchObject({
      codigo: 'NUMERO_MESA_EM_USO',
    });
  });

  it('atualiza capacidade e mantém o próprio número', async () => {
    const { service } = montar();

    const mesa = await service.atualizar('mesa-1', { numero: 1, capacidade: 8 });

    expect(mesa.capacidade).toBe(8);
  });

  it('desativa mesa livre e permite reativar', async () => {
    const { service, mesas } = montar();

    await service.desativar('mesa-1');
    expect(mesas.get('mesa-1')?.ativa).toBe(false);

    await service.atualizar('mesa-1', { ativa: true });
    expect(mesas.get('mesa-1')?.ativa).toBe(true);
  });

  it('não desativa mesa em uso', async () => {
    const { service } = montar();

    await expect(service.desativar('mesa-2')).rejects.toMatchObject({
      status: 409,
      codigo: 'MESA_EM_USO',
    });
    await expect(service.atualizar('mesa-2', { ativa: false })).rejects.toMatchObject({
      codigo: 'MESA_EM_USO',
    });
  });

  it('regenera o token e a URL de acesso (RN01)', async () => {
    const { service } = montar();

    const mesa = await service.regenerarToken('mesa-1');

    expect(mesa.token).toBe('token-novo-1');
    expect(mesa.urlAcesso).toBe('http://mesaon.local/mesa/token-novo-1');
  });

  it('gera o QR Code em PNG e SVG', async () => {
    const { service } = montar();

    const png = await service.qrCode('mesa-1', 'png');
    const svg = await service.qrCode('mesa-1', 'svg');

    expect(png.imagem.tipo).toBe('image/png');
    expect((png.imagem.conteudo as Buffer).subarray(1, 4).toString()).toBe('PNG');
    expect(svg.imagem.tipo).toBe('image/svg+xml');
    expect(svg.imagem.conteudo).toContain('<svg');
  });

  it('falha com MESA_NAO_ENCONTRADA', async () => {
    const { service } = montar();

    await expect(service.buscar('x')).rejects.toMatchObject({
      status: 404,
      codigo: 'MESA_NAO_ENCONTRADA',
    });
    await expect(service.atualizar('x', {})).rejects.toMatchObject({ status: 404 });
    await expect(service.desativar('x')).rejects.toMatchObject({ status: 404 });
    await expect(service.regenerarToken('x')).rejects.toMatchObject({ status: 404 });
    await expect(service.qrCode('x', 'png')).rejects.toMatchObject({ status: 404 });
  });
});
