import {
  EVENTOS,
  Perfil,
  SetorPreparo,
  StatusComanda,
  StatusItem,
  StatusMesa,
} from '@mesaon/shared';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { io as conectar, type Socket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import { criarContainer } from '../container';
import { bearer, criarRepositoriosEmMemoria, novoUsuario, tokensTeste } from '../testes/fakes';
import { novaMesa } from '../testes/mesasEmMemoria';
import {
  configurarConexoes,
  criarNotificadorSocket,
  criarSocketServer,
  salasDoPerfil,
} from './socketGateway';

const usuarios = {
  cozinha: novoUsuario({ perfil: Perfil.COZINHA }),
  bar: novoUsuario({ perfil: Perfil.BAR }),
  garcom: novoUsuario({ perfil: Perfil.GARCOM }),
};

const abertos: { fechar(): void }[] = [];
afterEach(() => abertos.splice(0).forEach((r) => r.fechar()));

async function iniciar() {
  const { repositorios } = criarRepositoriosEmMemoria({
    usuarios: Object.values(usuarios),
    mesas: [
      novaMesa({ numero: 1, token: 'tk-1', status: StatusMesa.OCUPADA }),
      novaMesa({ numero: 2, token: 'tk-2' }),
    ],
    atendimento: {
      comandas: [
        { id: 'c-1', mesaId: 'mesa-1', status: StatusComanda.ABERTA, abertaEm: new Date() },
      ],
    },
  });
  const httpServer = createServer();
  const io = criarSocketServer(httpServer, '*');
  const notificador = criarNotificadorSocket(io);
  const container = criarContainer(repositorios, {
    tokens: tokensTeste,
    urlWeb: 'http://x',
    notificador,
  });
  configurarConexoes(io, {
    authService: container.authService,
    mesaRepository: repositorios.mesaRepository,
    comandaRepository: repositorios.comandaRepository,
  });
  await new Promise<void>((ok) => httpServer.listen(0, ok));
  const url = `http://localhost:${(httpServer.address() as AddressInfo).port}`;
  const clientes: Socket[] = [];
  abertos.push({
    fechar: () => {
      clientes.forEach((c) => c.disconnect());
      void io.close();
    },
  });

  async function cliente(auth?: { token: string }) {
    const socket = conectar(url, { auth, transports: ['websocket'], reconnection: false });
    clientes.push(socket);
    await new Promise<void>((ok, falha) => {
      socket.once('connect', ok);
      socket.once('connect_error', falha);
    });
    return socket;
  }

  return { notificador, cliente, url };
}

/** Coleta eventos de um socket por um instante (para afirmar o que chegou e o que não chegou). */
function coletar(socket: Socket, evento: string) {
  const recebidos: unknown[] = [];
  socket.on(evento, (payload: unknown) => recebidos.push(payload));
  return recebidos;
}
const esperar = (ms = 60) => new Promise((ok) => setTimeout(ok, ms));

describe('salasDoPerfil', () => {
  it.each([
    [Perfil.COZINHA, ['setor:COZINHA']],
    [Perfil.BAR, ['setor:BAR']],
    [Perfil.GARCOM, ['garcons', 'salao']],
    [Perfil.RECEPCAO, ['salao']],
    [Perfil.ADMIN, ['setor:COZINHA', 'setor:BAR', 'salao']],
  ])('%s → %j', (perfil, esperado) => {
    expect(salasDoPerfil(perfil)).toEqual(esperado);
  });
});

describe('SocketGateway (docs/06)', () => {
  it('cada setor recebe só o seu pedido:criado', async () => {
    const { notificador, cliente } = await iniciar();
    const cozinha = await cliente({ token: (await bearer(usuarios.cozinha)).slice(7) });
    const bar = await cliente({ token: (await bearer(usuarios.bar)).slice(7) });
    const daCozinha = coletar(cozinha, EVENTOS.PEDIDO_CRIADO);
    const doBar = coletar(bar, EVENTOS.PEDIDO_CRIADO);

    notificador.pedidoCriado(SetorPreparo.COZINHA, {
      pedidoId: 'p',
      mesaNumero: 1,
      criadoEm: '',
      itens: [],
    });
    await esperar();

    expect(daCozinha).toHaveLength(1);
    expect(doBar).toHaveLength(0);
  });

  it('cliente entra na sala da própria mesa e recebe item:status só dela', async () => {
    const { notificador, cliente } = await iniciar();
    const mesa1 = await cliente();
    const mesa2 = await cliente();
    expect(await mesa1.emitWithAck('entrar:mesa', { token: 'tk-1' })).toEqual({ ok: true });
    expect(await mesa2.emitWithAck('entrar:mesa', { token: 'tk-2' })).toEqual({ ok: true });
    const daMesa1 = coletar(mesa1, EVENTOS.ITEM_STATUS);
    const daMesa2 = coletar(mesa2, EVENTOS.ITEM_STATUS);

    notificador.itemStatus(
      { mesaId: 'mesa-1', setor: SetorPreparo.COZINHA },
      { itemId: 'i', status: StatusItem.PRONTO, atualizadoEm: '' },
    );
    await esperar();

    expect(daMesa1).toEqual([{ itemId: 'i', status: 'PRONTO', atualizadoEm: '' }]);
    expect(daMesa2).toEqual([]);
  });

  it('token de mesa inválido é recusado no entrar:mesa', async () => {
    const { cliente } = await iniciar();
    const socket = await cliente();

    expect(await socket.emitWithAck('entrar:mesa', { token: 'nao-existe' })).toEqual({
      ok: false,
      mensagem: 'QR Code inválido. Chame um atendente.',
    });
  });

  it('entrar:mesa confere a comanda: a atual entra; outra (já encerrada) é avisada e não entra', async () => {
    const { notificador, cliente } = await iniciar();
    const atual = await cliente();
    const antiga = await cliente();

    expect(await atual.emitWithAck('entrar:mesa', { token: 'tk-1', comandaId: 'c-1' })).toEqual({
      ok: true,
    });
    expect(
      await antiga.emitWithAck('entrar:mesa', { token: 'tk-1', comandaId: 'c-velha' }),
    ).toEqual({ ok: false, comandaEncerrada: true, mensagem: 'Esta conta foi encerrada.' });
    // Mesa sem comanda aberta: qualquer comanda informada já foi encerrada.
    expect(await antiga.emitWithAck('entrar:mesa', { token: 'tk-2', comandaId: 'c-1' })).toEqual(
      expect.objectContaining({ ok: false, comandaEncerrada: true }),
    );

    const naAtual = coletar(atual, EVENTOS.COMANDA_ENCERRADA);
    const naAntiga = coletar(antiga, EVENTOS.COMANDA_ENCERRADA);
    notificador.comandaEncerrada('mesa-1', { comandaId: 'c-1' });
    await esperar();

    expect(naAtual).toEqual([{ comandaId: 'c-1' }]);
    expect(naAntiga).toEqual([]);
  });

  it('garçom recebe item pronto e mudança de mesa; cozinha não', async () => {
    const { notificador, cliente } = await iniciar();
    const garcom = await cliente({ token: (await bearer(usuarios.garcom)).slice(7) });
    const cozinha = await cliente({ token: (await bearer(usuarios.cozinha)).slice(7) });
    const prontos = coletar(garcom, EVENTOS.ITEM_PRONTO);
    const mesas = coletar(garcom, EVENTOS.MESA_STATUS);
    const naCozinha = coletar(cozinha, EVENTOS.ITEM_PRONTO);

    notificador.itemPronto({ itemId: 'i', mesaNumero: 1, nomeProduto: 'Risoto', quantidade: 1 });
    notificador.mesaStatus({ mesaId: 'mesa-1', numero: 1, status: StatusMesa.OCUPADA });
    await esperar();

    expect(prontos).toHaveLength(1);
    expect(mesas).toHaveLength(1);
    expect(naCozinha).toHaveLength(0);
  });

  it('garçons recebem item:status (para a lista de prontos) e chamados; a mesa recebe chamado:atendido', async () => {
    const { notificador, cliente } = await iniciar();
    const garcom = await cliente({ token: (await bearer(usuarios.garcom)).slice(7) });
    const mesa1 = await cliente();
    await mesa1.emitWithAck('entrar:mesa', { token: 'tk-1' });
    const statusGarcom = coletar(garcom, EVENTOS.ITEM_STATUS);
    const novos = coletar(garcom, EVENTOS.CHAMADO_NOVO);
    const atendidosGarcom = coletar(garcom, EVENTOS.CHAMADO_ATENDIDO);
    const atendidosMesa = coletar(mesa1, EVENTOS.CHAMADO_ATENDIDO);

    notificador.itemStatus(
      { mesaId: 'mesa-1', setor: SetorPreparo.BAR },
      { itemId: 'i', status: StatusItem.ENTREGUE, atualizadoEm: '' },
    );
    notificador.chamadoNovo({ chamadoId: 'c', mesaNumero: 1, tipo: 'CHAMADO' });
    notificador.chamadoAtendido('mesa-1', { chamadoId: 'c' });
    await esperar();

    expect(statusGarcom).toHaveLength(1);
    expect(novos).toHaveLength(1);
    expect(atendidosGarcom).toEqual([{ chamadoId: 'c' }]);
    expect(atendidosMesa).toEqual([{ chamadoId: 'c' }]);
  });

  it('JWT inválido no handshake é recusado', async () => {
    const { cliente } = await iniciar();

    await expect(cliente({ token: 'jwt-falso' })).rejects.toThrow('NAO_AUTENTICADO');
  });
});
