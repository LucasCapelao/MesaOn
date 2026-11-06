import {
  StatusChamado,
  StatusMesa,
  TipoChamado,
  type ChamadoDTO,
  type PainelGarcomDTO,
} from '@mesaon/shared';
import { ConflitoDeEstado, NaoEncontrado, RegraDeNegocio } from '../../errors';
import type { Notificador } from '../../realtime/notificador';
import type { ComandaRepository } from '../contas/comandas.repository';
import { buscarMesaDoCliente } from '../mesas/acesso.service';
import type { MesaRepository } from '../mesas/mesas.repository';
import { assertTransicaoMesa } from '../mesas/transicoes';
import type { PedidoRepository } from '../pedidos/pedidos.repository';
import type { Chamado, ChamadoRepository } from './chamados.repository';

interface Dependencias {
  chamadoRepository: ChamadoRepository;
  comandaRepository: ComandaRepository;
  mesaRepository: MesaRepository;
  pedidoRepository: PedidoRepository;
  notificador: Notificador;
}

export const paraChamadoDTO = (c: Chamado): ChamadoDTO => ({
  id: c.id,
  comandaId: c.comandaId,
  mesaNumero: c.mesaNumero,
  tipo: c.tipo,
  status: c.status,
  criadoEm: c.criadoEm.toISOString(),
});

const jaAtendido = () =>
  new ConflitoDeEstado('CHAMADO_JA_ATENDIDO', 'Este chamado já foi atendido por outro garçom.');

// UC06 — Chamar garçom, UC10 — Receber notificações, UC11 — Atender chamado (RF09, RF16–RF18, RN08)
export function criarChamadosService(deps: Dependencias) {
  const { chamadoRepository, comandaRepository, mesaRepository, pedidoRepository, notificador } =
    deps;

  return {
    /** Cliente chama o garçom. Chamar de novo com um chamado aberto devolve o mesmo (sem duplicar). */
    async chamarGarcom(token: string): Promise<{ chamado: ChamadoDTO; novo: boolean }> {
      const mesa = await buscarMesaDoCliente(mesaRepository, token);
      const comanda = await comandaRepository.buscarNaoEncerradaDaMesa(mesa.id);
      if (!comanda) {
        throw new ConflitoDeEstado(
          'CHAMADO_NAO_PERMITIDO',
          'Não há comanda aberta nesta mesa. Leia o QR Code novamente.',
        );
      }

      const existente = await chamadoRepository.buscarAbertoDaComanda(
        comanda.id,
        TipoChamado.CHAMADO,
      );
      if (existente) return { chamado: paraChamadoDTO(existente), novo: false };

      // RN08: com chamado aberto, a mesa fica Aguardando atendimento.
      let statusMesa: StatusMesa | null = null;
      if (mesa.status !== StatusMesa.AGUARDANDO_ATENDIMENTO) {
        assertTransicaoMesa(mesa.status, StatusMesa.AGUARDANDO_ATENDIMENTO);
        statusMesa = StatusMesa.AGUARDANDO_ATENDIMENTO;
      }

      const chamado = await chamadoRepository.abrir(
        { comandaId: comanda.id, mesaId: mesa.id, tipo: TipoChamado.CHAMADO },
        statusMesa,
      );
      if (!chamado) {
        // Dois toques ao mesmo tempo: o outro já abriu.
        const aberto = await chamadoRepository.buscarAbertoDaComanda(
          comanda.id,
          TipoChamado.CHAMADO,
        );
        if (!aberto) throw new Error('Chamado concorrente não encontrado');
        return { chamado: paraChamadoDTO(aberto), novo: false };
      }

      notificador.chamadoNovo({
        chamadoId: chamado.id,
        mesaNumero: mesa.numero,
        tipo: chamado.tipo,
      });
      if (statusMesa)
        notificador.mesaStatus({ mesaId: mesa.id, numero: mesa.numero, status: statusMesa });
      return { chamado: paraChamadoDTO(chamado), novo: true };
    },

    /** Garçom atende chamado comum. O de fechamento é atendido ao encerrar a conta (UC13). */
    async atender(chamadoId: string, garcom: { id: string }): Promise<ChamadoDTO> {
      const chamado = await chamadoRepository.buscarPorId(chamadoId);
      if (!chamado) throw new NaoEncontrado('CHAMADO_NAO_ENCONTRADO', 'Chamado não encontrado.');
      if (chamado.tipo === TipoChamado.FECHAMENTO) {
        throw new RegraDeNegocio(
          'CHAMADO_DE_FECHAMENTO',
          'O pedido de conta é atendido ao encerrar a conta da mesa.',
        );
      }
      if (chamado.status === StatusChamado.ATENDIDO) throw jaAtendido();

      const resultado = await chamadoRepository.atender(chamadoId, garcom.id, (situacao) => {
        // RN08: atendido um chamado comum, volta para Ocupada — se não restar outro chamado aberto.
        if (situacao.chamadosAbertosRestantes > 0) return null;
        if (situacao.statusMesa !== StatusMesa.AGUARDANDO_ATENDIMENTO) return null;
        assertTransicaoMesa(situacao.statusMesa, StatusMesa.OCUPADA);
        return StatusMesa.OCUPADA;
      });
      if (!resultado) throw jaAtendido();

      notificador.chamadoAtendido(chamado.mesaId, { chamadoId });
      if (resultado.statusMesa) {
        notificador.mesaStatus({
          mesaId: chamado.mesaId,
          numero: chamado.mesaNumero,
          status: resultado.statusMesa,
        });
      }
      return paraChamadoDTO(resultado.chamado);
    },

    /** Tudo o que o garçom precisa ver ao abrir o app (UC10). */
    async painel(): Promise<PainelGarcomDTO> {
      const [chamados, prontos, mesas] = await Promise.all([
        chamadoRepository.listarAbertos(),
        pedidoRepository.listarProntos(),
        mesaRepository.listar(),
      ]);
      return {
        chamados: chamados.map(paraChamadoDTO),
        itensProntos: prontos.map((i) => ({
          id: i.id,
          mesaNumero: i.mesaNumero,
          nomeProduto: i.nomeProduto,
          quantidade: i.quantidade,
          setorPreparo: i.setorPreparo,
          atualizadoEm: i.atualizadoEm.toISOString(),
        })),
        mesasAguardandoLimpeza: mesas
          .filter((m) => m.ativa && m.status === StatusMesa.AGUARDANDO_LIMPEZA)
          .map(({ id, numero, capacidade, status }) => ({ id, numero, capacidade, status })),
      };
    },
  };
}

export type ChamadosService = ReturnType<typeof criarChamadosService>;
