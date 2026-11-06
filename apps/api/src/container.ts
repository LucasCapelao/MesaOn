// Composição das dependências: repositórios → services → middlewares.
// Os testes montam o mesmo container com repositórios em memória.
import { criarMiddlewaresAutenticacao } from './middlewares/autenticacao';
import { criarAuthService } from './modules/auth/auth.service';
import type { ServicoTokens } from './modules/auth/tokens';
import type { CardapioRepository } from './modules/cardapio/cardapio.repository';
import type { ChamadoRepository } from './modules/chamados/chamados.repository';
import { criarChamadosService } from './modules/chamados/chamados.service';
import { criarCardapioService } from './modules/cardapio/cardapio.service';
import type { ComandaRepository } from './modules/contas/comandas.repository';
import { criarContasService } from './modules/contas/contas.service';
import { criarAcessoMesaService } from './modules/mesas/acesso.service';
import type { MesaRepository } from './modules/mesas/mesas.repository';
import { criarMesasService } from './modules/mesas/mesas.service';
import type { PedidoRepository } from './modules/pedidos/pedidos.repository';
import { criarPedidosService } from './modules/pedidos/pedidos.service';
import { criarPreparoService } from './modules/pedidos/preparo.service';
import type { ReservaRepository } from './modules/reservas/reservas.repository';
import { criarReservasService } from './modules/reservas/reservas.service';
import type { UsuarioRepository } from './modules/usuarios/usuarios.repository';
import { criarUsuariosService } from './modules/usuarios/usuarios.service';
import { notificadorNulo, type Notificador } from './realtime/notificador';

export interface Repositorios {
  usuarioRepository: UsuarioRepository;
  cardapioRepository: CardapioRepository;
  mesaRepository: MesaRepository;
  comandaRepository: ComandaRepository;
  reservaRepository: ReservaRepository;
  pedidoRepository: PedidoRepository;
  chamadoRepository: ChamadoRepository;
}

export interface Configuracao {
  tokens: ServicoTokens;
  urlWeb: string;
  notificador?: Notificador;
  /** RF15 — LIMITE_ATRASO_MINUTOS */
  limiteAtrasoMinutos?: number;
  /** RN11 — TAXA_SERVICO_PERCENTUAL */
  taxaServicoPercentual?: number;
  /** Relógio (RN12); os testes fixam a hora. */
  agora?: () => Date;
  /** FUSO_HORARIO do restaurante. */
  fuso?: string;
}

export function criarContainer(repositorios: Repositorios, configuracao: Configuracao) {
  const {
    tokens,
    urlWeb,
    notificador = notificadorNulo,
    limiteAtrasoMinutos = 20,
    taxaServicoPercentual = 10,
    agora,
    fuso = 'America/Sao_Paulo',
  } = configuracao;
  const authService = criarAuthService({ ...repositorios, tokens });

  return {
    authService,
    usuariosService: criarUsuariosService(repositorios),
    cardapioService: criarCardapioService(repositorios),
    mesasService: criarMesasService({ ...repositorios, urlWeb }),
    acessoMesaService: criarAcessoMesaService({ ...repositorios, notificador }),
    pedidosService: criarPedidosService({ ...repositorios, notificador }),
    preparoService: criarPreparoService({ ...repositorios, notificador, limiteAtrasoMinutos }),
    chamadosService: criarChamadosService({ ...repositorios, notificador }),
    reservasService: criarReservasService({ ...repositorios, notificador, fuso, agora }),
    contasService: criarContasService({
      ...repositorios,
      notificador,
      taxaServicoPercentual,
      agora,
    }),
    autenticacao: criarMiddlewaresAutenticacao(authService),
  };
}

export type Container = ReturnType<typeof criarContainer>;
