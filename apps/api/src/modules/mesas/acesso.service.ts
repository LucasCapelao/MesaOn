import { StatusMesa, type AcessoMesaDTO, type AcessoMesaEntradaDTO } from '@mesaon/shared';
import { ConflitoDeEstado, NaoEncontrado } from '../../errors';
import type { Notificador } from '../../realtime/notificador';
import type { Comanda, ComandaRepository } from '../contas/comandas.repository';
import type { ReservaRepository } from '../reservas/reservas.repository';
import type { Mesa, MesaRepository } from './mesas.repository';

interface Dependencias {
  mesaRepository: MesaRepository;
  comandaRepository: ComandaRepository;
  reservaRepository: ReservaRepository;
  notificador: Notificador;
}

/** Mesa válida para o cliente: token existente e mesa ativa (RNF08, UC01-E1). */
export async function buscarMesaDoCliente(mesaRepository: MesaRepository, token: string) {
  const mesa = await mesaRepository.buscarPorToken(token);
  if (!mesa?.ativa) {
    throw new NaoEncontrado('MESA_NAO_ENCONTRADA', 'QR Code inválido. Chame um atendente.');
  }
  return mesa;
}

/** Compara nomes sem diferenciar maiúsculas, acentos e espaços extras. */
export function normalizarNome(nome: string) {
  return nome
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/** Confere o nome informado com o da reserva: nome completo ou só o primeiro nome. */
export function nomeConfere(informado: string, daReserva: string) {
  const a = normalizarNome(informado);
  const b = normalizarNome(daReserva);
  return a !== '' && (a === b || b.startsWith(`${a} `));
}

const paraAcessoDTO = (mesa: Mesa, comanda: Comanda): AcessoMesaDTO => ({
  mesa: { numero: mesa.numero, status: mesa.status },
  comanda: { id: comanda.id, status: comanda.status, abertaEm: comanda.abertaEm.toISOString() },
});

// UC01 — Acessar mesa via QR Code (RF01, RN02, RN03)
export function criarAcessoMesaService({
  mesaRepository,
  comandaRepository,
  reservaRepository,
  notificador,
}: Dependencias) {
  /** Abre a comanda (mesa → Ocupada). Se outra pessoa abriu no mesmo instante, entra na dela. */
  async function abrirComanda(mesa: Mesa, reservaId?: string): Promise<AcessoMesaDTO> {
    const comanda = await comandaRepository.abrir({ mesaId: mesa.id, reservaId });
    if (!comanda) {
      const existente = await comandaRepository.buscarNaoEncerradaDaMesa(mesa.id);
      if (!existente) throw new Error(`Falha ao abrir comanda da mesa ${mesa.numero}`);
      const atual = (await mesaRepository.buscarPorId(mesa.id)) ?? mesa;
      return paraAcessoDTO(atual, existente);
    }
    const ocupada = { ...mesa, status: StatusMesa.OCUPADA };
    notificador.mesaStatus({ mesaId: mesa.id, numero: mesa.numero, status: ocupada.status });
    return paraAcessoDTO(ocupada, comanda);
  }

  return {
    async acessar(token: string, { nomeReserva }: AcessoMesaEntradaDTO): Promise<AcessoMesaDTO> {
      const mesa = await buscarMesaDoCliente(mesaRepository, token);

      if (mesa.status === StatusMesa.AGUARDANDO_LIMPEZA) {
        throw new ConflitoDeEstado(
          'MESA_EM_LIMPEZA',
          'Esta mesa está sendo preparada. Aguarde a liberação pelo garçom.',
        ); // UC01-E2, RN03
      }

      // UC01-A1: mesa já em uso → entra na comanda existente.
      const existente = await comandaRepository.buscarNaoEncerradaDaMesa(mesa.id);
      if (existente) return paraAcessoDTO(mesa, existente);

      if (mesa.status === StatusMesa.RESERVADA) {
        // UC01-A2: só o cliente da reserva abre a comanda.
        const reserva = await reservaRepository.buscarAtivaDaMesa(mesa.id);
        if (reserva && !nomeReserva) {
          throw new ConflitoDeEstado(
            'MESA_RESERVADA',
            'Esta mesa está reservada. Informe o nome da reserva.',
          );
        }
        if (reserva && nomeReserva && !nomeConfere(nomeReserva, reserva.nomeCliente)) {
          throw new ConflitoDeEstado(
            'MESA_RESERVADA',
            'O nome não confere com a reserva desta mesa. Procure a recepção.',
          );
        }
        return abrirComanda(mesa, reserva?.id);
      }

      // Mesa Livre (RN02) — ou ocupada sem comanda, caso inconsistente que se corrige abrindo uma.
      return abrirComanda(mesa);
    },
  };
}

export type AcessoMesaService = ReturnType<typeof criarAcessoMesaService>;
