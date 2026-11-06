import { StatusItem, StatusMesa } from './enums';

/**
 * RN05/RN06 — transições permitidas do item: Recebido → Em preparo → Pronto → Entregue,
 * sem pular nem voltar; cancelamento só a partir de Recebido.
 * A API valida com `assertTransicaoItem`; o web usa a tabela para mostrar só ações válidas.
 */
export const TRANSICOES_ITEM: Record<StatusItem, readonly StatusItem[]> = {
  RECEBIDO: [StatusItem.EM_PREPARO, StatusItem.CANCELADO],
  EM_PREPARO: [StatusItem.PRONTO],
  PRONTO: [StatusItem.ENTREGUE],
  ENTREGUE: [],
  CANCELADO: [],
};

export function podeTransicionarItem(atual: StatusItem, novo: StatusItem): boolean {
  return TRANSICOES_ITEM[atual].includes(novo);
}

/** Status que aparecem no painel de preparo (UC09), em ordem de coluna. */
export const STATUS_PREPARO = [
  StatusItem.RECEBIDO,
  StatusItem.EM_PREPARO,
  StatusItem.PRONTO,
] as const;

/**
 * Estados da mesa (docs/diagramas/05-diagrama-estados.png, RN02, RN03, RN08, RN10, RN12).
 * Ocupada → Aguardando limpeza cobre o encerramento de conta ainda Aberta (UC13, pré-condição).
 */
export const TRANSICOES_MESA: Record<StatusMesa, readonly StatusMesa[]> = {
  LIVRE: [StatusMesa.OCUPADA, StatusMesa.RESERVADA],
  RESERVADA: [StatusMesa.OCUPADA, StatusMesa.LIVRE],
  OCUPADA: [StatusMesa.AGUARDANDO_ATENDIMENTO, StatusMesa.AGUARDANDO_LIMPEZA],
  AGUARDANDO_ATENDIMENTO: [StatusMesa.OCUPADA, StatusMesa.AGUARDANDO_LIMPEZA],
  AGUARDANDO_LIMPEZA: [StatusMesa.LIVRE, StatusMesa.RESERVADA],
};

export function podeTransicionarMesa(atual: StatusMesa, novo: StatusMesa): boolean {
  return TRANSICOES_MESA[atual].includes(novo);
}
