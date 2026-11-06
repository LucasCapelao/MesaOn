import { describe, expect, it } from 'vitest';
import { StatusItem } from './enums';
import { podeTransicionarItem } from './transicoes';

const todos = Object.values(StatusItem);
const permitidas = new Set([
  'RECEBIDO>EM_PREPARO',
  'RECEBIDO>CANCELADO',
  'EM_PREPARO>PRONTO',
  'PRONTO>ENTREGUE',
]);

describe('podeTransicionarItem (RN05, RN06)', () => {
  it.each(todos.flatMap((de) => todos.map((para) => [de, para] as const)))(
    '%s → %s',
    (de, para) => {
      expect(podeTransicionarItem(de, para)).toBe(permitidas.has(`${de}>${para}`));
    },
  );
});
