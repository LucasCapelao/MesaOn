import type { RespostaErro } from '@mesaon/shared';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { ErroDominio, NaoEncontrado } from '../errors';

export const rotaNaoEncontrada: RequestHandler = (req) => {
  throw new NaoEncontrado(
    'ROTA_NAO_ENCONTRADA',
    `Rota ${req.method} ${req.originalUrl.split('?')[0]} não encontrada.`,
  );
};

function corpoErro(codigo: string, mensagem: string, campos?: Record<string, string>) {
  const corpo: RespostaErro = { erro: { codigo, mensagem, ...(campos && { campos }) } };
  return corpo;
}

function ehJsonInvalido(erro: unknown) {
  return (
    erro instanceof SyntaxError &&
    'type' in erro &&
    (erro as { type?: unknown }).type === 'entity.parse.failed'
  );
}

export const tratarErros: ErrorRequestHandler = (erro: unknown, _req, res, _next) => {
  if (erro instanceof ErroDominio) {
    res.status(erro.status).json(corpoErro(erro.codigo, erro.message, erro.campos));
    return;
  }

  if (erro instanceof ZodError) {
    const campos: Record<string, string> = {};
    for (const issue of erro.issues) {
      const campo = issue.path.join('.') || '_';
      campos[campo] ??= issue.message;
    }
    const mensagem = erro.issues[0]?.message ?? 'Dados inválidos.';
    res.status(400).json(corpoErro('DADOS_INVALIDOS', mensagem, campos));
    return;
  }

  if (ehJsonInvalido(erro)) {
    res.status(400).json(corpoErro('JSON_INVALIDO', 'O corpo da requisição não é um JSON válido.'));
    return;
  }

  console.error(erro);
  res.status(500).json(corpoErro('ERRO_INTERNO', 'Erro interno. Tente novamente.'));
};
