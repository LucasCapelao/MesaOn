import { StatusMesa } from '@mesaon/shared';
import { describe, expect, it } from 'vitest';
import { assertTransicaoMesa } from './transicoes';

describe('assertTransicaoMesa', () => {
  it('aceita transições do diagrama de estados', () => {
    expect(() =>
      assertTransicaoMesa(StatusMesa.OCUPADA, StatusMesa.AGUARDANDO_ATENDIMENTO),
    ).not.toThrow();
    expect(() =>
      assertTransicaoMesa(StatusMesa.AGUARDANDO_LIMPEZA, StatusMesa.LIVRE),
    ).not.toThrow();
  });

  it('recusa as demais com TRANSICAO_INVALIDA e mensagem em português', () => {
    expect(() => assertTransicaoMesa(StatusMesa.LIVRE, StatusMesa.AGUARDANDO_ATENDIMENTO)).toThrow(
      expect.objectContaining({
        status: 409,
        codigo: 'TRANSICAO_INVALIDA',
        message: 'A mesa não pode passar de Livre para Aguardando atendimento.',
      }),
    );
  });
});
