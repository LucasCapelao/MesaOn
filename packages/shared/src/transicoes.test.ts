import { describe, expect, it } from 'vitest';
import { StatusItem, StatusMesa } from './enums';
import { podeTransicionarItem, podeTransicionarMesa } from './transicoes';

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

describe('podeTransicionarMesa (diagrama de estados, RN08, RN10)', () => {
  const mesas = Object.values(StatusMesa);
  const validasMesa = new Set([
    'LIVRE>OCUPADA',
    'LIVRE>RESERVADA',
    'RESERVADA>OCUPADA',
    'RESERVADA>LIVRE',
    'OCUPADA>AGUARDANDO_ATENDIMENTO',
    'OCUPADA>AGUARDANDO_LIMPEZA',
    'AGUARDANDO_ATENDIMENTO>OCUPADA',
    'AGUARDANDO_ATENDIMENTO>AGUARDANDO_LIMPEZA',
    'AGUARDANDO_LIMPEZA>LIVRE',
    'AGUARDANDO_LIMPEZA>RESERVADA',
  ]);
  it.each(mesas.flatMap((de) => mesas.map((para) => [de, para] as const)))(
    '%s → %s',
    (de, para) => {
      expect(podeTransicionarMesa(de, para)).toBe(validasMesa.has(`${de}>${para}`));
    },
  );
});
