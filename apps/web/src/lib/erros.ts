import type { ZodError } from 'zod';
import { ErroApi } from './api';

/** Primeira mensagem de cada campo de um erro do Zod. */
export function errosPorCampo(erro: ZodError): Record<string, string> {
  const campos: Record<string, string> = {};
  for (const issue of erro.issues) {
    const campo = issue.path.join('.') || '_';
    campos[campo] ??= issue.message;
  }
  return campos;
}

export function mensagemDeErro(erro: unknown): string {
  if (erro instanceof ErroApi) return erro.message;
  return 'Algo deu errado. Tente novamente.';
}
