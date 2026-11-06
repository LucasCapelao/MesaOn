// DTOs de saída da API (formato JSON das respostas).
import type { Perfil } from './enums';

/** Corpo de erro padrão da API (docs/05-api.md). */
export interface RespostaErro {
  erro: {
    codigo: string;
    mensagem: string;
    /** Mensagem por campo, presente em erros de validação (DADOS_INVALIDOS). */
    campos?: Record<string, string>;
  };
}

export interface UsuarioDTO {
  id: string;
  nome: string;
  email: string;
  perfil: Perfil;
  ativo: boolean;
  criadoEm: string;
}

export interface LoginRespostaDTO {
  token: string;
  usuario: UsuarioDTO;
}
