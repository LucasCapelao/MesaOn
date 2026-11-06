import type { SetorPreparo, StatusItem, StatusMesa } from './enums';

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
