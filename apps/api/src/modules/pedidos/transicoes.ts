import { ROTULO_STATUS_ITEM, StatusItem, podeTransicionarItem } from '@mesaon/shared';
import { ConflitoDeEstado } from '../../errors';

/**
 * Validação única das transições do item. RN06: Recebido → Em preparo →
 * Pronto → Entregue, sem pular nem voltar. RN05: cancelar só enquanto Recebido.
 */
export function assertTransicaoItem(atual: StatusItem, novo: StatusItem): void {
  if (podeTransicionarItem(atual, novo)) return;

  const mensagem =
    novo === StatusItem.CANCELADO
      ? `Não é possível cancelar: o item já está ${ROTULO_STATUS_ITEM[atual].toLocaleLowerCase('pt-BR')}.`
      : `Não é possível passar de ${ROTULO_STATUS_ITEM[atual]} para ${ROTULO_STATUS_ITEM[novo]}.`;
  throw new ConflitoDeEstado('TRANSICAO_INVALIDA', mensagem);
}
