import { StatusComanda, StatusMesa, StatusReserva } from '@mesaon/shared';
import { describe, expect, it } from 'vitest';
import { criarNotificadorEspiao } from '../../testes/atendimentoEmMemoria';
import { criarRepositoriosEmMemoria } from '../../testes/fakes';
import { novaMesa } from '../../testes/mesasEmMemoria';
import { criarAcessoMesaService, nomeConfere } from './acesso.service';

function montar(mesa = novaMesa({ numero: 7, token: 'tk' }), reservas = [] as never[]) {
  const dados = criarRepositoriosEmMemoria({ mesas: [mesa], atendimento: { reservas } });
  const espiao = criarNotificadorEspiao();
  const service = criarAcessoMesaService({
    ...dados.repositorios,
    notificador: espiao.notificador,
  });
  return { service, ...dados, eventos: espiao.eventos, mesa: dados.mesas.get(mesa.id)! };
}

describe('acessoMesaService (UC01)', () => {
  it('mesa livre: abre comanda, ocupa a mesa e avisa o salão (RN02)', async () => {
    const { service, mesa, eventos, atendimento } = montar();

    const acesso = await service.acessar('tk', {});

    expect(acesso.mesa).toEqual({ numero: 7, status: StatusMesa.OCUPADA });
    expect(acesso.comanda.status).toBe(StatusComanda.ABERTA);
    expect(mesa.status).toBe(StatusMesa.OCUPADA);
    expect(atendimento.comandas.size).toBe(1);
    expect(eventos.mesaStatus).toEqual([
      { mesaId: mesa.id, numero: 7, status: StatusMesa.OCUPADA },
    ]);
  });

  it('mesa ocupada: segundo cliente entra na mesma comanda (A1)', async () => {
    const { service, atendimento, eventos } = montar();

    const primeiro = await service.acessar('tk', {});
    const segundo = await service.acessar('tk', {});

    expect(segundo.comanda.id).toBe(primeiro.comanda.id);
    expect(atendimento.comandas.size).toBe(1);
    expect(eventos.mesaStatus).toHaveLength(1);
  });

  it('acesso simultâneo: quem chega depois entra na comanda aberta pelo outro', async () => {
    const { service, repositorios } = montar();
    // Simula a corrida: entre a consulta e a abertura, outra requisição abriu a comanda.
    const buscar = repositorios.comandaRepository.buscarNaoEncerradaDaMesa;
    let primeiraConsulta = true;
    repositorios.comandaRepository.buscarNaoEncerradaDaMesa = async (mesaId) => {
      if (primeiraConsulta) {
        primeiraConsulta = false;
        await repositorios.comandaRepository.abrir({ mesaId });
        return null;
      }
      return buscar(mesaId);
    };

    const acesso = await service.acessar('tk', {});

    expect(acesso.comanda.id).toBe((await buscar('mesa-7'))!.id);
  });

  it.each([['token inexistente', 'outro']])('%s: QR Code inválido (E1)', async (_caso, token) => {
    const { service } = montar();

    await expect(service.acessar(token, {})).rejects.toMatchObject({
      status: 404,
      codigo: 'MESA_NAO_ENCONTRADA',
      message: 'QR Code inválido. Chame um atendente.',
    });
  });

  it('mesa desativada: QR Code inválido', async () => {
    const { service } = montar(novaMesa({ numero: 7, token: 'tk', ativa: false }));

    await expect(service.acessar('tk', {})).rejects.toMatchObject({
      codigo: 'MESA_NAO_ENCONTRADA',
    });
  });

  it('mesa aguardando limpeza não aceita acesso (E2, RN03)', async () => {
    const { service, atendimento } = montar(
      novaMesa({ numero: 7, token: 'tk', status: StatusMesa.AGUARDANDO_LIMPEZA }),
    );

    await expect(service.acessar('tk', {})).rejects.toMatchObject({
      status: 409,
      codigo: 'MESA_EM_LIMPEZA',
    });
    expect(atendimento.comandas.size).toBe(0);
  });

  describe('mesa reservada (A2)', () => {
    const reservada = () => novaMesa({ numero: 7, token: 'tk', status: StatusMesa.RESERVADA });
    const reserva = {
      id: 'r1',
      mesaId: 'mesa-7',
      nomeCliente: 'João da Silva',
      dataHora: new Date('2026-11-06T20:00:00Z'),
      status: StatusReserva.ATIVA,
    };

    it('pede o nome da reserva', async () => {
      const { service } = montar(reservada(), [reserva] as never[]);

      await expect(service.acessar('tk', {})).rejects.toMatchObject({
        status: 409,
        codigo: 'MESA_RESERVADA',
        message: 'Esta mesa está reservada. Informe o nome da reserva.',
      });
    });

    it('nome que não confere orienta procurar a recepção', async () => {
      const { service, atendimento } = montar(reservada(), [reserva] as never[]);

      await expect(service.acessar('tk', { nomeReserva: 'Maria' })).rejects.toMatchObject({
        codigo: 'MESA_RESERVADA',
        message: 'O nome não confere com a reserva desta mesa. Procure a recepção.',
      });
      expect(atendimento.comandas.size).toBe(0);
    });

    it('nome que confere abre a comanda e conclui a reserva', async () => {
      const { service, atendimento, mesa } = montar(reservada(), [reserva] as never[]);

      await service.acessar('tk', { nomeReserva: 'joao' });

      expect(mesa.status).toBe(StatusMesa.OCUPADA);
      expect(atendimento.reservas.get('r1')?.status).toBe(StatusReserva.CONCLUIDA);
    });

    it('sem reserva ativa registrada, abre normalmente', async () => {
      const { service, mesa } = montar(reservada());

      await service.acessar('tk', {});

      expect(mesa.status).toBe(StatusMesa.OCUPADA);
    });
  });
});

describe('nomeConfere', () => {
  it.each([
    ['João da Silva', 'joao da silva', true],
    ['  JOÃO   DA SILVA ', 'João da Silva', true],
    ['João', 'João da Silva', true],
    ['Jo', 'João da Silva', false],
    ['Silva', 'João da Silva', false],
    ['', 'João', false],
  ])('"%s" × "%s" → %s', (informado, reserva, esperado) => {
    expect(nomeConfere(informado, reserva)).toBe(esperado);
  });
});
