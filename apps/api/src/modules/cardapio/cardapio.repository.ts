import type { SetorPreparo } from '@mesaon/shared';
import type { PrismaClient } from '../../generated/prisma/client';

export interface Categoria {
  id: string;
  nome: string;
  ordem: number;
  totalProdutos: number;
}

export interface Ingrediente {
  id: string;
  nome: string;
  removivel: boolean;
}

export interface Adicional {
  id: string;
  nome: string;
  precoCentavos: number;
}

export interface Produto {
  id: string;
  nome: string;
  descricao: string | null;
  fotoUrl: string | null;
  precoCentavos: number;
  setorPreparo: SetorPreparo;
  disponivel: boolean;
  categoriaId: string;
  ingredientes: Ingrediente[];
  adicionais: Adicional[];
}

export interface DadosCategoria {
  nome: string;
  ordem: number;
}

/** Itens com `id` são atualizados; sem `id`, criados; os que ficarem de fora são removidos. */
export interface ListasPersonalizacao {
  ingredientes?: { id?: string; nome: string; removivel: boolean }[];
  adicionais?: { id?: string; nome: string; precoCentavos: number }[];
}

export interface DadosProduto {
  nome: string;
  descricao?: string | null;
  fotoUrl?: string | null;
  precoCentavos: number;
  setorPreparo: SetorPreparo;
  disponivel: boolean;
  categoriaId: string;
}

export interface CategoriaComProdutos {
  id: string;
  nome: string;
  produtos: Produto[];
}

export interface CardapioRepository {
  listarCategorias(): Promise<Categoria[]>;
  buscarCategoria(id: string): Promise<Categoria | null>;
  criarCategoria(dados: DadosCategoria): Promise<Categoria>;
  atualizarCategoria(id: string, dados: Partial<DadosCategoria>): Promise<Categoria>;
  excluirCategoria(id: string): Promise<void>;

  listarProdutos(filtro?: { categoriaId?: string }): Promise<Produto[]>;
  buscarProduto(id: string): Promise<Produto | null>;
  buscarProdutosPorIds(ids: string[]): Promise<Produto[]>;
  criarProduto(dados: DadosProduto & ListasPersonalizacao): Promise<Produto>;
  atualizarProduto(
    id: string,
    dados: Partial<DadosProduto> & ListasPersonalizacao,
  ): Promise<Produto>;
  excluirProduto(id: string): Promise<void>;
  contarPedidosDoProduto(id: string): Promise<number>;

  /** Categorias em ordem de exibição com seus produtos (UC02). */
  listarCardapioCompleto(): Promise<CategoriaComProdutos[]>;
}

const incluirPersonalizacao = {
  ingredientes: { orderBy: { nome: 'asc' } },
  adicionais: { orderBy: { nome: 'asc' } },
} as const;

const ordemCategorias = [{ ordem: 'asc' }, { nome: 'asc' }] as const;

function paraCategoria(c: {
  id: string;
  nome: string;
  ordem: number;
  _count: { produtos: number };
}) {
  return { id: c.id, nome: c.nome, ordem: c.ordem, totalProdutos: c._count.produtos };
}

export function criarCardapioRepository(prisma: PrismaClient): CardapioRepository {
  const comContagem = { _count: { select: { produtos: true } } } as const;

  return {
    async listarCategorias() {
      const categorias = await prisma.categoria.findMany({
        include: comContagem,
        orderBy: [...ordemCategorias],
      });
      return categorias.map(paraCategoria);
    },

    async buscarCategoria(id) {
      const categoria = await prisma.categoria.findUnique({ where: { id }, include: comContagem });
      return categoria && paraCategoria(categoria);
    },

    async criarCategoria(dados) {
      return paraCategoria(await prisma.categoria.create({ data: dados, include: comContagem }));
    },

    async atualizarCategoria(id, dados) {
      return paraCategoria(
        await prisma.categoria.update({ where: { id }, data: dados, include: comContagem }),
      );
    },

    async excluirCategoria(id) {
      await prisma.categoria.delete({ where: { id } });
    },

    listarProdutos: (filtro = {}) =>
      prisma.produto.findMany({
        where: filtro.categoriaId ? { categoriaId: filtro.categoriaId } : {},
        include: incluirPersonalizacao,
        orderBy: { nome: 'asc' },
      }),

    buscarProduto: (id) =>
      prisma.produto.findUnique({ where: { id }, include: incluirPersonalizacao }),

    buscarProdutosPorIds: (ids) =>
      prisma.produto.findMany({ where: { id: { in: ids } }, include: incluirPersonalizacao }),

    criarProduto: ({ ingredientes = [], adicionais = [], ...dados }) =>
      prisma.produto.create({
        data: {
          ...dados,
          ingredientes: {
            create: ingredientes.map(({ nome, removivel }) => ({ nome, removivel })),
          },
          adicionais: {
            create: adicionais.map(({ nome, precoCentavos }) => ({ nome, precoCentavos })),
          },
        },
        include: incluirPersonalizacao,
      }),

    atualizarProduto: (id, { ingredientes, adicionais, ...dados }) =>
      prisma.$transaction(async (tx) => {
        await tx.produto.update({ where: { id }, data: dados });

        if (ingredientes) {
          const manter = ingredientes.flatMap((i) => (i.id ? [i.id] : []));
          await tx.ingrediente.deleteMany({ where: { produtoId: id, id: { notIn: manter } } });
          for (const { id: idIngrediente, nome, removivel } of ingredientes) {
            if (idIngrediente) {
              await tx.ingrediente.update({
                where: { id: idIngrediente },
                data: { nome, removivel },
              });
            } else {
              await tx.ingrediente.create({ data: { nome, removivel, produtoId: id } });
            }
          }
        }

        if (adicionais) {
          const manter = adicionais.flatMap((a) => (a.id ? [a.id] : []));
          await tx.adicional.deleteMany({ where: { produtoId: id, id: { notIn: manter } } });
          for (const { id: idAdicional, nome, precoCentavos } of adicionais) {
            if (idAdicional) {
              await tx.adicional.update({
                where: { id: idAdicional },
                data: { nome, precoCentavos },
              });
            } else {
              await tx.adicional.create({ data: { nome, precoCentavos, produtoId: id } });
            }
          }
        }

        return tx.produto.findUniqueOrThrow({ where: { id }, include: incluirPersonalizacao });
      }),

    async excluirProduto(id) {
      await prisma.produto.delete({ where: { id } });
    },

    contarPedidosDoProduto: (id) => prisma.itemPedido.count({ where: { produtoId: id } }),

    listarCardapioCompleto: () =>
      prisma.categoria.findMany({
        orderBy: [...ordemCategorias],
        select: {
          id: true,
          nome: true,
          produtos: { include: incluirPersonalizacao, orderBy: { nome: 'asc' } },
        },
      }),
  };
}
