import { StatusItem } from './enums';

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
