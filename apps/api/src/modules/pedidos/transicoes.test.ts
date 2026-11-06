import { StatusItem } from '@mesaon/shared';
import { describe, expect, it } from 'vitest';
import { assertTransicaoItem } from './transicoes';

const todos = Object.values(StatusItem);
const validas = new Set([
  'RECEBIDO>EM_PREPARO',
  'RECEBIDO>CANCELADO',
  'EM_PREPARO>PRONTO',
  'PRONTO>ENTREGUE',
]);

describe('assertTransicaoItem (RN05, RN06)', () => {
  it.each(todos.flatMap((de) => todos.map((para) => [de, para] as const)))(
    '%s → %s',
    (de, para) => {
      if (validas.has(`${de}>${para}`)) {
        expect(() => assertTransicaoItem(de, para)).not.toThrow();
      } else {
        expect(() => assertTransicaoItem(de, para)).toThrow(
          expect.objectContaining({ status: 409, codigo: 'TRANSICAO_INVALIDA' }),
        );
      }
    },
  );

  it('explica por que não dá para cancelar (RN05)', () => {
    expect(() => assertTransicaoItem(StatusItem.EM_PREPARO, StatusItem.CANCELADO)).toThrow(
      'Não é possível cancelar: o item já está em preparo.',
    );
  });

  it('explica a transição recusada (RN06)', () => {
    expect(() => assertTransicaoItem(StatusItem.RECEBIDO, StatusItem.PRONTO)).toThrow(
      'Não é possível passar de Recebido para Pronto.',
    );
  });
});
