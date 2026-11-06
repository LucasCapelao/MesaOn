import { SetorPreparo } from '@mesaon/shared';
import type {
  CardapioRepository,
  Categoria,
  ListasPersonalizacao,
  Produto,
} from '../modules/cardapio/cardapio.repository';

export interface EstadoCardapio {
  categorias?: Omit<Categoria, 'totalProdutos'>[];
  produtos?: Produto[];
  /** ids de produtos que já aparecem em algum pedido */
  produtosPedidos?: string[];
}

export function novoProduto(dados: Partial<Produto> = {}): Produto {
  return {
    id: crypto.randomUUID(),
    nome: 'Produto',
    descricao: null,
    fotoUrl: null,
    precoCentavos: 1000,
    setorPreparo: SetorPreparo.COZINHA,
    disponivel: true,
    categoriaId: 'cat-1',
    ingredientes: [],
    adicionais: [],
    ...dados,
  };
}

const porNome = <T extends { nome: string }>(a: T, b: T) => a.nome.localeCompare(b.nome);

export function criarCardapioRepositoryEmMemoria(inicial: EstadoCardapio = {}) {
  const estado = {
    categorias: new Map((inicial.categorias ?? []).map((c) => [c.id, { ...c }])),
    produtos: new Map((inicial.produtos ?? []).map((p) => [p.id, structuredClone(p)])),
    produtosPedidos: new Set(inicial.produtosPedidos ?? []),
  };

  const comTotal = (c: Omit<Categoria, 'totalProdutos'>): Categoria => ({
    ...c,
    totalProdutos: [...estado.produtos.values()].filter((p) => p.categoriaId === c.id).length,
  });

  const ordenarCategorias = () =>
    [...estado.categorias.values()].sort((a, b) => a.ordem - b.ordem || porNome(a, b));

  /** Mantém ids existentes, gera ids para os novos e ordena por nome (como o repositório real). */
  const comIds = <T extends { nome: string; id?: string }>(itens: T[]) =>
    itens.map((item) => ({ ...item, id: item.id ?? crypto.randomUUID() })).sort(porNome);

  const repositorio: CardapioRepository = {
    listarCategorias: async () => ordenarCategorias().map(comTotal),
    buscarCategoria: async (id) => {
      const c = estado.categorias.get(id);
      return c ? comTotal(c) : null;
    },
    async criarCategoria(dados) {
      const categoria = { id: crypto.randomUUID(), ...dados };
      estado.categorias.set(categoria.id, categoria);
      return comTotal(categoria);
    },
    async atualizarCategoria(id, dados) {
      const atualizada = { ...estado.categorias.get(id)!, ...dados };
      estado.categorias.set(id, atualizada);
      return comTotal(atualizada);
    },
    async excluirCategoria(id) {
      estado.categorias.delete(id);
    },

    listarProdutos: async (filtro = {}) =>
      [...estado.produtos.values()]
        .filter((p) => !filtro.categoriaId || p.categoriaId === filtro.categoriaId)
        .sort(porNome),
    buscarProduto: async (id) => estado.produtos.get(id) ?? null,
    buscarProdutosPorIds: async (ids) =>
      ids.flatMap((id) => {
        const produto = estado.produtos.get(id);
        return produto ? [produto] : [];
      }),
    async criarProduto({ ingredientes = [], adicionais = [], ...dados }) {
      const produto = novoProduto({
        ...dados,
        descricao: dados.descricao ?? null,
        fotoUrl: dados.fotoUrl ?? null,
        ingredientes: comIds(ingredientes),
        adicionais: comIds(adicionais),
      });
      estado.produtos.set(produto.id, produto);
      return produto;
    },
    async atualizarProduto(
      id,
      { ingredientes, adicionais, ...dados }: Partial<Produto> & ListasPersonalizacao,
    ) {
      const atual = estado.produtos.get(id)!;
      const atualizado: Produto = {
        ...atual,
        ...dados,
        ingredientes: ingredientes ? comIds(ingredientes) : atual.ingredientes,
        adicionais: adicionais ? comIds(adicionais) : atual.adicionais,
      };
      estado.produtos.set(id, atualizado);
      return atualizado;
    },
    async excluirProduto(id) {
      estado.produtos.delete(id);
    },
    contarPedidosDoProduto: async (id) => (estado.produtosPedidos.has(id) ? 1 : 0),

    listarCardapioCompleto: async () =>
      ordenarCategorias().map((c) => ({
        id: c.id,
        nome: c.nome,
        produtos: [...estado.produtos.values()].filter((p) => p.categoriaId === c.id).sort(porNome),
      })),
  };

  return { repositorio, estado };
}
