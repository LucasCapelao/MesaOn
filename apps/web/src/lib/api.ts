import type { RespostaErro } from '@mesaon/shared';
import { lerToken } from './sessao';

export class ErroApi extends Error {
  readonly status: number;
  readonly codigo: string;
  readonly campos: Record<string, string>;

  constructor(status: number, { codigo, mensagem, campos }: RespostaErro['erro']) {
    super(mensagem);
    this.name = 'ErroApi';
    this.status = status;
    this.codigo = codigo;
    this.campos = campos ?? {};
  }
}

type Metodo = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

let aoPerderSessao: (() => void) | undefined;

/** Chamado quando a API responde 401 a uma requisição autenticada (token expirado ou usuário desativado). */
export function definirAoPerderSessao(callback: (() => void) | undefined) {
  aoPerderSessao = callback;
}

function ehRespostaErro(corpo: unknown): corpo is RespostaErro {
  return typeof corpo === 'object' && corpo !== null && 'erro' in corpo;
}

export async function api<T>(caminho: string, opcoes: { metodo?: Metodo; corpo?: unknown } = {}) {
  const token = lerToken();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opcoes.corpo !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let resposta: Response;
  try {
    resposta = await fetch(`/api${caminho}`, {
      method: opcoes.metodo ?? 'GET',
      headers,
      body: opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
    });
  } catch {
    throw new ErroApi(0, {
      codigo: 'SEM_CONEXAO',
      mensagem: 'Não foi possível falar com o servidor. Verifique a conexão.',
    });
  }

  if (resposta.status === 204) return undefined as T;

  const corpo: unknown = await resposta.json().catch(() => undefined);

  if (!resposta.ok) {
    if (resposta.status === 401 && token) aoPerderSessao?.();
    throw new ErroApi(
      resposta.status,
      ehRespostaErro(corpo)
        ? corpo.erro
        : { codigo: 'ERRO_DESCONHECIDO', mensagem: 'Algo deu errado. Tente novamente.' },
    );
  }

  return corpo as T;
}
