import {
  StatusMesa,
  type AtualizarCategoriaDTO,
  type AtualizarProdutoDTO,
  type CardapioDTO,
  type CategoriaDTO,
  type ProdutoDTO,
  type ProdutoValidadoDTO,
} from '@mesaon/shared';
import { ConflitoDeEstado, NaoEncontrado, RegraDeNegocio } from '../../errors';
import type { MesaRepository } from '../mesas/mesas.repository';
import type { CardapioRepository, ListasPersonalizacao, Produto } from './cardapio.repository';

interface Dependencias {
  cardapioRepository: CardapioRepository;
  mesaRepository: MesaRepository;
}

const categoriaNaoEncontrada = () =>
  new NaoEncontrado('CATEGORIA_NAO_ENCONTRADA', 'Categoria não encontrada.');
const produtoNaoEncontrado = () =>
  new NaoEncontrado('PRODUTO_NAO_ENCONTRADO', 'Produto não encontrado.');

export const paraProdutoDTO = (produto: Produto): ProdutoDTO => ({ ...produto });

// UC17 — Manter cardápio (RF26–RF28) e UC02 — Consultar cardápio (RF02)
export function criarCardapioService({ cardapioRepository, mesaRepository }: Dependencias) {
  async function categoriaOuFalhar(id: string) {
    const categoria = await cardapioRepository.buscarCategoria(id);
    if (!categoria) throw categoriaNaoEncontrada();
    return categoria;
  }

  async function produtoOuFalhar(id: string) {
    const produto = await cardapioRepository.buscarProduto(id);
    if (!produto) throw produtoNaoEncontrado();
    return produto;
  }

  /** A categoria informada no corpo precisa existir (422, pois o recurso da URL existe). */
  async function garantirCategoriaDoProduto(categoriaId: string) {
    if (!(await cardapioRepository.buscarCategoria(categoriaId))) {
      throw new RegraDeNegocio('CATEGORIA_NAO_ENCONTRADA', 'A categoria escolhida não existe.');
    }
  }

  /** Ingredientes e adicionais com `id` precisam ser deste produto. */
  function garantirPersonalizacaoDoProduto(produto: Produto, listas: ListasPersonalizacao) {
    const verificar = (itens: { id?: string }[] | undefined, existentes: { id: string }[]) => {
      const ids = new Set(existentes.map((e) => e.id));
      if (itens?.some((item) => item.id !== undefined && !ids.has(item.id))) {
        throw new RegraDeNegocio(
          'PERSONALIZACAO_INVALIDA',
          'Ingrediente ou adicional não pertence a este produto.',
        );
      }
    };
    verificar(listas.ingredientes, produto.ingredientes);
    verificar(listas.adicionais, produto.adicionais);
  }

  return {
    // ---------- Categorias ----------
    listarCategorias: (): Promise<CategoriaDTO[]> => cardapioRepository.listarCategorias(),

    criarCategoria: (dados: { nome: string; ordem: number }): Promise<CategoriaDTO> =>
      cardapioRepository.criarCategoria(dados),

    async atualizarCategoria(id: string, dados: AtualizarCategoriaDTO): Promise<CategoriaDTO> {
      await categoriaOuFalhar(id);
      return cardapioRepository.atualizarCategoria(id, dados);
    },

    async excluirCategoria(id: string): Promise<void> {
      const categoria = await categoriaOuFalhar(id);
      if (categoria.totalProdutos > 0) {
        throw new ConflitoDeEstado(
          'CATEGORIA_COM_PRODUTOS',
          'Mova ou exclua os produtos da categoria antes de excluí-la.',
        );
      }
      await cardapioRepository.excluirCategoria(id);
    },

    // ---------- Produtos ----------
    async listarProdutos(filtro: { categoriaId?: string } = {}): Promise<ProdutoDTO[]> {
      return (await cardapioRepository.listarProdutos(filtro)).map(paraProdutoDTO);
    },

    async buscarProduto(id: string): Promise<ProdutoDTO> {
      return paraProdutoDTO(await produtoOuFalhar(id));
    },

    async criarProduto(dados: ProdutoValidadoDTO): Promise<ProdutoDTO> {
      await garantirCategoriaDoProduto(dados.categoriaId);
      // Na criação, ids de ingredientes/adicionais são ignorados.
      const produto = await cardapioRepository.criarProduto({
        ...dados,
        ingredientes: dados.ingredientes.map(({ nome, removivel }) => ({ nome, removivel })),
        adicionais: dados.adicionais.map(({ nome, precoCentavos }) => ({ nome, precoCentavos })),
      });
      return paraProdutoDTO(produto);
    },

    async atualizarProduto(id: string, dados: AtualizarProdutoDTO): Promise<ProdutoDTO> {
      const produto = await produtoOuFalhar(id);
      if (dados.categoriaId !== undefined) await garantirCategoriaDoProduto(dados.categoriaId);
      garantirPersonalizacaoDoProduto(produto, dados);
      return paraProdutoDTO(await cardapioRepository.atualizarProduto(id, dados));
    },

    /** RF28: indisponível continua no cardápio, sinalizado, mas não pode ser pedido. */
    async alterarDisponibilidade(id: string, disponivel: boolean): Promise<ProdutoDTO> {
      await produtoOuFalhar(id);
      return paraProdutoDTO(await cardapioRepository.atualizarProduto(id, { disponivel }));
    },

    /** Produto já pedido não pode ser excluído (o histórico das comandas o referencia). */
    async excluirProduto(id: string): Promise<void> {
      await produtoOuFalhar(id);
      if ((await cardapioRepository.contarPedidosDoProduto(id)) > 0) {
        throw new ConflitoDeEstado(
          'PRODUTO_COM_PEDIDOS',
          'Este produto já foi pedido e não pode ser excluído. Marque-o como indisponível.',
        );
      }
      await cardapioRepository.excluirProduto(id);
    },

    // ---------- Cardápio público (UC02) ----------
    async cardapioDaMesa(token: string): Promise<CardapioDTO> {
      const mesa = await mesaRepository.buscarPorToken(token);
      if (!mesa?.ativa) {
        throw new NaoEncontrado(
          'MESA_NAO_ENCONTRADA',
          'Mesa não encontrada. Leia novamente o QR Code da mesa.',
        );
      }
      if (mesa.status === StatusMesa.AGUARDANDO_LIMPEZA) {
        throw new ConflitoDeEstado(
          'MESA_EM_LIMPEZA',
          'Esta mesa está sendo preparada. Aguarde a liberação pelo garçom.',
        ); // RN03
      }

      const categorias = await cardapioRepository.listarCardapioCompleto();
      return {
        mesaNumero: mesa.numero,
        categorias: categorias
          .filter((categoria) => categoria.produtos.length > 0)
          .map(({ id, nome, produtos }) => ({
            id,
            nome,
            produtos: produtos.map(({ categoriaId: _categoriaId, ...produto }) => produto),
          })),
      };
    },
  };
}

export type CardapioService = ReturnType<typeof criarCardapioService>;
