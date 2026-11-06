// DTOs de saída da API (formato JSON das respostas).
import type { Perfil, SetorPreparo, StatusMesa } from './enums';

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

export interface CategoriaDTO {
  id: string;
  nome: string;
  ordem: number;
  totalProdutos: number;
}

export interface IngredienteDTO {
  id: string;
  nome: string;
  removivel: boolean;
}

export interface AdicionalDTO {
  id: string;
  nome: string;
  precoCentavos: number;
}

export interface ProdutoDTO {
  id: string;
  nome: string;
  descricao: string | null;
  fotoUrl: string | null;
  precoCentavos: number;
  setorPreparo: SetorPreparo;
  disponivel: boolean;
  categoriaId: string;
  ingredientes: IngredienteDTO[];
  adicionais: AdicionalDTO[];
}

export interface MesaDTO {
  id: string;
  numero: number;
  capacidade: number;
  token: string;
  status: StatusMesa;
  ativa: boolean;
  /** URL que vai no QR Code: `${WEB_URL}/mesa/{token}` (RN01). */
  urlAcesso: string;
}

/** Cardápio público da mesa (UC02, RF02). */
export interface CardapioDTO {
  mesaNumero: number;
  categorias: {
    id: string;
    nome: string;
    produtos: Omit<ProdutoDTO, 'categoriaId'>[];
  }[];
}
