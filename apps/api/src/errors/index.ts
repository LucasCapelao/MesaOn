// Erros de domínio. O middleware `tratarErros` os traduz para HTTP.

export abstract class ErroDominio extends Error {
  abstract readonly status: number;
  readonly codigo: string;
  /** Mensagem por campo/posição do corpo (ex.: `itens.2.produtoId`), quando fizer sentido. */
  readonly campos?: Record<string, string>;

  constructor(codigo: string, mensagem: string, campos?: Record<string, string>) {
    super(mensagem);
    this.name = new.target.name;
    this.codigo = codigo;
    this.campos = campos;
  }
}

/** 404 — recurso inexistente. */
export class NaoEncontrado extends ErroDominio {
  readonly status = 404;
}

/** 409 — operação incompatível com o estado atual. */
export class ConflitoDeEstado extends ErroDominio {
  readonly status = 409;
}

/** 422 — violação de regra de negócio. */
export class RegraDeNegocio extends ErroDominio {
  readonly status = 422;
}

/** 401 (não autenticado) ou 403 (sem permissão). */
export class NaoAutorizado extends ErroDominio {
  readonly status: 401 | 403;

  constructor(codigo: string, mensagem: string, status: 401 | 403 = 401) {
    super(codigo, mensagem);
    this.status = status;
  }

  static naoAutenticado(mensagem = 'Faça login para continuar.') {
    return new NaoAutorizado('NAO_AUTENTICADO', mensagem, 401);
  }

  static semPermissao(mensagem = 'Seu perfil não tem acesso a este recurso.') {
    return new NaoAutorizado('SEM_PERMISSAO', mensagem, 403);
  }
}
