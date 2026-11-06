import { ROTULO_STATUS_MESA, podeTransicionarMesa, type StatusMesa } from '@mesaon/shared';
import { ConflitoDeEstado } from '../../errors';

/** Validação única das transições da mesa (diagrama de estados). */
export function assertTransicaoMesa(atual: StatusMesa, novo: StatusMesa): void {
  if (podeTransicionarMesa(atual, novo)) return;
  throw new ConflitoDeEstado(
    'TRANSICAO_INVALIDA',
    `A mesa não pode passar de ${ROTULO_STATUS_MESA[atual]} para ${ROTULO_STATUS_MESA[novo]}.`,
  );
}
