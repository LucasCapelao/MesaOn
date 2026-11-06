import {
  StatusMesa,
  StatusReserva,
  type CriarReservaDTO,
  type FiltroReservasDTO,
  type ReservaDTO,
} from '@mesaon/shared';
import { ConflitoDeEstado, NaoEncontrado, RegraDeNegocio } from '../../errors';
import type { Notificador } from '../../realtime/notificador';
import type { MesaRepository } from '../mesas/mesas.repository';
import { assertTransicaoMesa } from '../mesas/transicoes';
import { dataNoFuso, horaNoFuso, limitesDoDia } from './fuso';
import {
  INTERVALO_ENTRE_RESERVAS_MINUTOS,
  TOLERANCIA_RESERVA_MINUTOS,
  ANTECEDENCIA_RESERVA_MINUTOS,
  reservaSeguraMesa,
} from './regras';
import type { Reserva, ReservaRepository } from './reservas.repository';

interface Dependencias {
  reservaRepository: ReservaRepository;
  mesaRepository: MesaRepository;
  notificador: Notificador;
  /** FUSO_HORARIO do restaurante (dias e horários nas mensagens). */
  fuso: string;
  agora?: () => Date;
}

const MINUTO = 60_000;

export const paraReservaDTO = (r: Reserva): ReservaDTO => ({
  id: r.id,
  mesaId: r.mesaId,
  mesaNumero: r.mesaNumero,
  nomeCliente: r.nomeCliente,
  telefone: r.telefone,
  dataHora: r.dataHora.toISOString(),
  pessoas: r.pessoas,
  status: r.status,
  criadaEm: r.criadaEm.toISOString(),
});

// UC16 — Reservar mesa (RF24, RF25) e a janela do RN12
export function criarReservasService(deps: Dependencias) {
  const { reservaRepository, mesaRepository, notificador, fuso, agora = () => new Date() } = deps;

  /**
   * RN12: a mesa fica Reservada enquanto alguma reserva ativa estiver na janela (30 min antes
   * a 15 min depois do horário) e volta a Livre quando nenhuma estiver. Mesas em uso não mudam.
   * Devolve se a mesa mudou.
   */
  async function sincronizarMesa(mesaId: string, instante: Date): Promise<boolean> {
    const mesa = await mesaRepository.buscarPorId(mesaId);
    if (!mesa?.ativa) return false;
    const ativas = await reservaRepository.listarAtivasDaMesa(mesaId);
    const segura = ativas.some((r) => reservaSeguraMesa(r.dataHora, instante));

    const novo =
      mesa.status === StatusMesa.LIVRE && segura
        ? StatusMesa.RESERVADA
        : mesa.status === StatusMesa.RESERVADA && !segura
          ? StatusMesa.LIVRE
          : null;
    if (!novo) return false;
    assertTransicaoMesa(mesa.status, novo);
    // Condicional: se alguém abriu a comanda nesse meio-tempo, a mesa já não está mais no status lido.
    if (!(await mesaRepository.atualizarStatus(mesa.id, mesa.status, novo))) return false;
    notificador.mesaStatus({ mesaId: mesa.id, numero: mesa.numero, status: novo });
    return true;
  }

  return {
    /** Reservas do dia (no fuso do restaurante), de todos os status, por horário. */
    async listarDoDia({ data }: FiltroReservasDTO = {}): Promise<ReservaDTO[]> {
      const { inicio, fim } = limitesDoDia(data ?? dataNoFuso(agora(), fuso), fuso);
      return (await reservaRepository.listarPorPeriodo(inicio, fim)).map(paraReservaDTO);
    },

    async criar(dados: CriarReservaDTO): Promise<ReservaDTO> {
      const instante = agora();
      const dataHora = new Date(dados.dataHora);
      if (dataHora.getTime() <= instante.getTime()) {
        const mensagem = 'Escolha um horário a partir de agora.';
        throw new RegraDeNegocio('HORARIO_INVALIDO', mensagem, { dataHora: mensagem });
      }

      const reserva = await reservaRepository.criar({ ...dados, dataHora }, (mesa, ativas) => {
        if (!mesa?.ativa) {
          const mensagem = 'Mesa não encontrada.';
          throw new RegraDeNegocio('MESA_NAO_ENCONTRADA', mensagem, { mesaId: mensagem });
        }
        if (dados.pessoas > mesa.capacidade) {
          const mensagem = `A mesa ${mesa.numero} comporta ${mesa.capacidade} pessoas.`;
          throw new RegraDeNegocio('CAPACIDADE_INSUFICIENTE', mensagem, { pessoas: mensagem });
        }
        const conflito = ativas.find(
          (r) =>
            Math.abs(r.dataHora.getTime() - dataHora.getTime()) <
            INTERVALO_ENTRE_RESERVAS_MINUTOS * MINUTO,
        );
        if (conflito) {
          const mensagem = `A mesa ${mesa.numero} já tem reserva às ${horaNoFuso(conflito.dataHora, fuso)}.`;
          throw new ConflitoDeEstado('MESA_JA_RESERVADA', mensagem, { dataHora: mensagem });
        }
      });

      // Reserva para daqui a pouco: a mesa já fica Reservada (RN12).
      if (reservaSeguraMesa(dataHora, instante)) await sincronizarMesa(reserva.mesaId, instante);
      return paraReservaDTO(reserva);
    },

    /** RF25 — Cancela; a mesa Reservada por ela volta a Livre (diagrama de estados). */
    async cancelar(id: string): Promise<ReservaDTO> {
      const reserva = await reservaRepository.buscarPorId(id);
      if (!reserva) throw new NaoEncontrado('RESERVA_NAO_ENCONTRADA', 'Reserva não encontrada.');
      const naoAtiva = () =>
        new ConflitoDeEstado('RESERVA_NAO_ATIVA', 'Só é possível cancelar uma reserva ativa.');
      if (reserva.status !== StatusReserva.ATIVA) throw naoAtiva();

      const cancelada = await reservaRepository.atualizarStatus(
        id,
        StatusReserva.ATIVA,
        StatusReserva.CANCELADA,
      );
      if (!cancelada) throw naoAtiva();
      await sincronizarMesa(cancelada.mesaId, agora());
      return paraReservaDTO(cancelada);
    },

    /**
     * Rotina do RN12 (a cada minuto): expira reservas sem o cliente até 15 min depois do
     * horário e acerta as mesas — Reservada 30 min antes, Livre quando nada mais as segura.
     */
    async processarJanelas(): Promise<{ expiradas: number; mesasAlteradas: number }> {
      const instante = agora();
      const candidatas = await reservaRepository.listarAtivasAte(
        new Date(instante.getTime() + ANTECEDENCIA_RESERVA_MINUTOS * MINUTO),
      );

      let expiradas = 0;
      for (const reserva of candidatas) {
        const limite = reserva.dataHora.getTime() + TOLERANCIA_RESERVA_MINUTOS * MINUTO;
        if (instante.getTime() <= limite) continue;
        const expirou = await reservaRepository.atualizarStatus(
          reserva.id,
          StatusReserva.ATIVA,
          StatusReserva.EXPIRADA,
        );
        if (expirou) expiradas++;
      }

      // Mesas das reservas da janela e as já Reservadas (que podem precisar voltar a Livre).
      const reservadas = (await mesaRepository.listar())
        .filter((m) => m.status === StatusMesa.RESERVADA)
        .map((m) => m.id);
      const mesas = new Set([...candidatas.map((r) => r.mesaId), ...reservadas]);
      let mesasAlteradas = 0;
      for (const mesaId of mesas) {
        if (await sincronizarMesa(mesaId, instante)) mesasAlteradas++;
      }
      return { expiradas, mesasAlteradas };
    },
  };
}

export type ReservasService = ReturnType<typeof criarReservasService>;
