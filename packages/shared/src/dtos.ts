// DTOs de saída da API (formato JSON das respostas).
import type {
  Perfil,
  SetorPreparo,
  StatusChamado,
  StatusComanda,
  StatusItem,
  StatusMesa,
  TipoChamado,
} from './enums';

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

/** Resposta de POST /mesas/{token}/acesso (UC01). */
export interface AcessoMesaDTO {
  mesa: { numero: number; status: StatusMesa };
  comanda: { id: string; status: StatusComanda; abertaEm: string };
}

export interface AdicionalEscolhidoDTO {
  nome: string;
  precoCentavos: number;
}

export interface ItemPedidoDTO {
  id: string;
  produtoId: string;
  nomeProduto: string;
  setorPreparo: SetorPreparo;
  quantidade: number;
  /** Preço base + adicionais, congelado no momento do pedido (RNF10). */
  precoUnitCentavos: number;
  removidos: string[];
  adicionais: AdicionalEscolhidoDTO[];
  observacao: string | null;
  status: StatusItem;
  atualizadoEm: string;
}

export interface PedidoDTO {
  id: string;
  criadoEm: string;
  itens: ItemPedidoDTO[];
}

/** Item como aparece no painel de preparo (UC09, RF13). */
export interface ItemPreparoDTO {
  id: string;
  pedidoId: string;
  mesaNumero: number;
  nomeProduto: string;
  setorPreparo: SetorPreparo;
  quantidade: number;
  removidos: string[];
  adicionais: string[];
  observacao: string | null;
  status: StatusItem;
  criadoEm: string;
  atualizadoEm: string;
}

/** Resposta de GET /preparo/itens. */
export interface FilaPreparoDTO {
  /** RF15: itens esperando mais que isso são destacados. */
  limiteAtrasoMinutos: number;
  itens: ItemPreparoDTO[];
}

/** Mesa no mapa de mesas e no app do garçom (sem token: o QR Code é só do admin). */
export interface MesaResumoDTO {
  id: string;
  numero: number;
  capacidade: number;
  status: StatusMesa;
}

export interface ChamadoDTO {
  id: string;
  mesaNumero: number;
  tipo: TipoChamado;
  status: StatusChamado;
  criadoEm: string;
}

/** Item pronto aguardando entrega (UC10, UC12). */
export interface ItemProntoDTO {
  id: string;
  mesaNumero: number;
  nomeProduto: string;
  quantidade: number;
  setorPreparo: SetorPreparo;
  /** Quando ficou pronto. */
  atualizadoEm: string;
}

/** GET /garcom/painel (UC10, UC11, UC12, UC14). */
export interface PainelGarcomDTO {
  /** Abertos, do mais antigo para o mais novo (RF17). */
  chamados: ChamadoDTO[];
  itensProntos: ItemProntoDTO[];
  mesasAguardandoLimpeza: MesaResumoDTO[];
}
