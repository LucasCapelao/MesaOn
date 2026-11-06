import type {
  FormaPagamento,
  SetorPreparo,
  StatusItem,
  StatusMesa,
  StatusReserva,
  TipoChamado,
} from './enums';

/** Rótulos para a interface. */
export const ROTULO_STATUS_MESA: Record<StatusMesa, string> = {
  LIVRE: 'Livre',
  RESERVADA: 'Reservada',
  OCUPADA: 'Ocupada',
  AGUARDANDO_ATENDIMENTO: 'Aguardando atendimento',
  AGUARDANDO_LIMPEZA: 'Aguardando limpeza',
};

export const ROTULO_SETOR: Record<SetorPreparo, string> = {
  COZINHA: 'Cozinha',
  BAR: 'Bar',
};

export const ROTULO_STATUS_ITEM: Record<StatusItem, string> = {
  RECEBIDO: 'Recebido',
  EM_PREPARO: 'Em preparo',
  PRONTO: 'Pronto',
  ENTREGUE: 'Entregue',
  CANCELADO: 'Cancelado',
};

export const ROTULO_TIPO_CHAMADO: Record<TipoChamado, string> = {
  CHAMADO: 'Chamou o garçom',
  FECHAMENTO: 'Pediu a conta',
};

export const ROTULO_FORMA_PAGAMENTO: Record<FormaPagamento, string> = {
  DINHEIRO: 'Dinheiro',
  CARTAO_CREDITO: 'Cartão de crédito',
  CARTAO_DEBITO: 'Cartão de débito',
  PIX: 'Pix',
};

export const ROTULO_STATUS_RESERVA: Record<StatusReserva, string> = {
  ATIVA: 'Ativa',
  CONCLUIDA: 'Cliente chegou',
  CANCELADA: 'Cancelada',
  EXPIRADA: 'Não compareceu',
};
