import { StatusComanda, StatusMesa, StatusReserva } from '@mesaon/shared';
import { describe, expect, it } from 'vitest';
import { criarNotificadorEspiao, type ReservaEmMemoria } from '../../testes/atendimentoEmMemoria';
import { criarRepositoriosEmMemoria } from '../../testes/fakes';
import { novaMesa } from '../../testes/mesasEmMemoria';
import { criarAcessoMesaService } from '../mesas/acesso.service';
import { criarReservasService } from './reservas.service';

// 19:00 em São Paulo
const AGORA = new Date('2026-11-06T22:00:00Z');
const daqui = (minutos: number) => new Date(AGORA.getTime() + minutos * 60_000);

function reserva(dados: Partial<ReservaEmMemoria> & { id: string }): ReservaEmMemoria {
  return {
    mesaId: 'mesa-1',
    nomeCliente: 'Ana Souza',
    dataHora: daqui(120),
    status: StatusReserva.ATIVA,
    ...dados,
  };
}

function montar(
  opcoes: { reservas?: ReservaEmMemoria[]; statusMesa1?: StatusMesa; agora?: Date } = {},
) {
  const { reservas = [], statusMesa1 = StatusMesa.LIVRE } = opcoes;
  let relogio = opcoes.agora ?? AGORA;
  const dados = criarRepositoriosEmMemoria({
    mesas: [
      novaMesa({ numero: 1, token: 'tk-1', capacidade: 4, status: statusMesa1 }),
      novaMesa({ numero: 2, token: 'tk-2', capacidade: 2 }),
      novaMesa({ numero: 3, token: 'tk-3', ativa: false }),
    ],
    atendimento: { reservas },
  });
  const espiao = criarNotificadorEspiao();
  const deps = { ...dados.repositorios, notificador: espiao.notificador };
  return {
    service: criarReservasService({
      ...deps,
      fuso: 'America/Sao_Paulo',
      agora: () => relogio,
    }),
    acesso: criarAcessoMesaService(deps),
    mesas: dados.mesas,
    reservas: dados.atendimento.reservas,
    comandas: dados.atendimento.comandas,
    eventos: espiao.eventos,
    avancar: (minutos: number) => (relogio = new Date(relogio.getTime() + minutos * 60_000)),
  };
}

const nova = (
  dados: Partial<Parameters<ReturnType<typeof montar>['service']['criar']>[0]> = {},
) => ({
  mesaId: 'mesa-1',
  nomeCliente: 'Bruno Lima',
  telefone: '11987654321',
  dataHora: daqui(180).toISOString(),
  pessoas: 4,
  ...dados,
});

describe('reservasService.criar (UC16, RF24)', () => {
  it('registra a reserva ativa; com horário distante, a mesa continua Livre', async () => {
    const { service, mesas, eventos } = montar();

    const criada = await service.criar(nova());

    expect(criada).toMatchObject({
      mesaNumero: 1,
      nomeCliente: 'Bruno Lima',
      status: 'ATIVA',
      dataHora: daqui(180).toISOString(),
    });
    expect(mesas.get('mesa-1')!.status).toBe(StatusMesa.LIVRE);
    expect(eventos.mesaStatus).toEqual([]);
  });

  it('reserva para daqui a 20 min já deixa a mesa Reservada (RN12)', async () => {
    const { service, mesas, eventos } = montar();

    await service.criar(nova({ dataHora: daqui(20).toISOString() }));

    expect(mesas.get('mesa-1')!.status).toBe(StatusMesa.RESERVADA);
    expect(eventos.mesaStatus).toEqual([{ mesaId: 'mesa-1', numero: 1, status: 'RESERVADA' }]);
  });

  it('para daqui a pouco numa mesa ocupada: registra, mas não mexe na mesa', async () => {
    const { service, mesas } = montar({ statusMesa1: StatusMesa.OCUPADA });

    await service.criar(nova({ dataHora: daqui(20).toISOString() }));

    expect(mesas.get('mesa-1')!.status).toBe(StatusMesa.OCUPADA);
  });

  it('recusa horário passado, mesa inexistente ou inativa e grupo maior que a mesa', async () => {
    const { service, reservas } = montar();

    await expect(service.criar(nova({ dataHora: daqui(-5).toISOString() }))).rejects.toMatchObject({
      codigo: 'HORARIO_INVALIDO',
      status: 422,
      campos: { dataHora: expect.any(String) },
    });
    await expect(service.criar(nova({ mesaId: 'mesa-3' }))).rejects.toMatchObject({
      codigo: 'MESA_NAO_ENCONTRADA',
      status: 422,
      campos: { mesaId: 'Mesa não encontrada.' },
    });
    await expect(service.criar(nova({ mesaId: 'mesa-2', pessoas: 3 }))).rejects.toMatchObject({
      codigo: 'CAPACIDADE_INSUFICIENTE',
      message: 'A mesa 2 comporta 2 pessoas.',
      campos: { pessoas: 'A mesa 2 comporta 2 pessoas.' },
    });
    expect(reservas.size).toBe(0);
  });

  it('recusa outra reserva ativa da mesma mesa a menos de 2 h, mostrando a hora local', async () => {
    const { service } = montar({
      reservas: [reserva({ id: 'r-1', dataHora: daqui(120) })], // 21:00 em São Paulo
    });

    await expect(service.criar(nova({ dataHora: daqui(200).toISOString() }))).rejects.toMatchObject(
      {
        codigo: 'MESA_JA_RESERVADA',
        status: 409,
        message: 'A mesa 1 já tem reserva às 21:00.',
      },
    );
    // 2 h depois, ou em outra mesa, pode.
    await expect(
      service.criar(nova({ dataHora: daqui(240).toISOString() })),
    ).resolves.toBeDefined();
    await expect(
      service.criar(nova({ mesaId: 'mesa-2', pessoas: 2, dataHora: daqui(120).toISOString() })),
    ).resolves.toBeDefined();
  });

  it('reservas canceladas não contam como conflito', async () => {
    const { service } = montar({
      reservas: [reserva({ id: 'r-1', dataHora: daqui(120), status: StatusReserva.CANCELADA })],
    });
    await expect(
      service.criar(nova({ dataHora: daqui(120).toISOString() })),
    ).resolves.toBeDefined();
  });
});

describe('reservasService.listarDoDia', () => {
  it('lista o dia no fuso do restaurante, de todos os status, por horário', async () => {
    const { service } = montar({
      reservas: [
        reserva({ id: 'tarde', dataHora: new Date('2026-11-06T15:00:00Z') }), // 12:00 SP
        reserva({
          id: 'noite',
          dataHora: new Date('2026-11-07T01:30:00Z'),
          status: StatusReserva.CANCELADA,
        }), // 22:30 SP do dia 6
        reserva({ id: 'amanha', dataHora: new Date('2026-11-07T03:30:00Z') }), // 00:30 SP do dia 7
        reserva({ id: 'ontem', dataHora: new Date('2026-11-06T02:00:00Z') }), // 23:00 SP do dia 5
      ],
    });

    expect((await service.listarDoDia()).map((r) => r.id)).toEqual(['tarde', 'noite']);
    expect((await service.listarDoDia({ data: '2026-11-07' })).map((r) => r.id)).toEqual([
      'amanha',
    ]);
  });
});

describe('reservasService.cancelar (RF25)', () => {
  it('cancela e devolve a mesa Reservada para Livre', async () => {
    const { service, mesas, eventos } = montar({
      statusMesa1: StatusMesa.RESERVADA,
      reservas: [reserva({ id: 'r-1', dataHora: daqui(15) })],
    });

    const cancelada = await service.cancelar('r-1');

    expect(cancelada.status).toBe('CANCELADA');
    expect(mesas.get('mesa-1')!.status).toBe(StatusMesa.LIVRE);
    expect(eventos.mesaStatus).toEqual([{ mesaId: 'mesa-1', numero: 1, status: 'LIVRE' }]);
  });

  it('com outra reserva ainda na janela, a mesa continua Reservada', async () => {
    const { service, mesas } = montar({
      statusMesa1: StatusMesa.RESERVADA,
      reservas: [
        reserva({ id: 'r-1', dataHora: daqui(15) }),
        reserva({ id: 'r-2', dataHora: daqui(-10) }),
      ],
    });

    await service.cancelar('r-1');

    expect(mesas.get('mesa-1')!.status).toBe(StatusMesa.RESERVADA);
  });

  it('só cancela reserva ativa existente', async () => {
    const { service } = montar({
      reservas: [reserva({ id: 'r-1', status: StatusReserva.EXPIRADA })],
    });

    await expect(service.cancelar('r-1')).rejects.toMatchObject({
      codigo: 'RESERVA_NAO_ATIVA',
      status: 409,
    });
    await expect(service.cancelar('x')).rejects.toMatchObject({
      codigo: 'RESERVA_NAO_ENCONTRADA',
      status: 404,
    });
  });
});

describe('reservasService.processarJanelas (RN12)', () => {
  it('30 min antes a mesa fica Reservada; sem o cliente até 15 min depois, a reserva expira e a mesa volta a Livre', async () => {
    const { service, mesas, reservas, eventos, avancar } = montar({
      reservas: [reserva({ id: 'r-1', dataHora: daqui(45) })],
    });

    expect(await service.processarJanelas()).toEqual({ expiradas: 0, mesasAlteradas: 0 });
    expect(mesas.get('mesa-1')!.status).toBe(StatusMesa.LIVRE);

    avancar(15); // 30 min antes
    expect(await service.processarJanelas()).toEqual({ expiradas: 0, mesasAlteradas: 1 });
    expect(mesas.get('mesa-1')!.status).toBe(StatusMesa.RESERVADA);

    avancar(45); // 15 min depois do horário: ainda dentro da tolerância
    expect(await service.processarJanelas()).toEqual({ expiradas: 0, mesasAlteradas: 0 });

    avancar(1);
    expect(await service.processarJanelas()).toEqual({ expiradas: 1, mesasAlteradas: 1 });
    expect(reservas.get('r-1')!.status).toBe(StatusReserva.EXPIRADA);
    expect(mesas.get('mesa-1')!.status).toBe(StatusMesa.LIVRE);
    expect(eventos.mesaStatus.map((e) => e.status)).toEqual(['RESERVADA', 'LIVRE']);
  });

  it('cliente da reserva chega: a comanda conclui a reserva e a rotina não mexe mais na mesa (RN02)', async () => {
    const { service, acesso, mesas, reservas, avancar } = montar({
      reservas: [reserva({ id: 'r-1', dataHora: daqui(20), nomeCliente: 'Ana Souza' })],
    });
    await service.processarJanelas();

    await acesso.acessar('tk-1', { nomeReserva: 'ana' });
    avancar(60);
    await service.processarJanelas();

    expect(reservas.get('r-1')!.status).toBe(StatusReserva.CONCLUIDA);
    expect(mesas.get('mesa-1')!.status).toBe(StatusMesa.OCUPADA);
  });

  it('mesa ocupada na hora da reserva não é tocada; a reserva expira normalmente', async () => {
    const { service, mesas, reservas, comandas } = montar({
      statusMesa1: StatusMesa.OCUPADA,
      reservas: [reserva({ id: 'r-1', dataHora: daqui(-20) })],
    });
    comandas.set('c', { id: 'c', mesaId: 'mesa-1', status: StatusComanda.ABERTA, abertaEm: AGORA });

    expect(await service.processarJanelas()).toEqual({ expiradas: 1, mesasAlteradas: 0 });
    expect(reservas.get('r-1')!.status).toBe(StatusReserva.EXPIRADA);
    expect(mesas.get('mesa-1')!.status).toBe(StatusMesa.OCUPADA);
  });

  it('mesa Reservada sem nenhuma reserva ativa volta a Livre', async () => {
    const { service, mesas } = montar({ statusMesa1: StatusMesa.RESERVADA });

    expect(await service.processarJanelas()).toEqual({ expiradas: 0, mesasAlteradas: 1 });
    expect(mesas.get('mesa-1')!.status).toBe(StatusMesa.LIVRE);
  });
});
