import {
  StatusComanda,
  calcularPrecoUnitario,
  type CriarPedidoDTO,
  type ItemPedidoDTO,
  type ItemPreparoDTO,
  type PedidoDTO,
  type SetorPreparo,
} from '@mesaon/shared';
import { ConflitoDeEstado, RegraDeNegocio } from '../../errors';
import type { Notificador } from '../../realtime/notificador';
import type { CardapioRepository, Produto } from '../cardapio/cardapio.repository';
import type { ComandaRepository } from '../contas/comandas.repository';
import { buscarMesaDoCliente } from '../mesas/acesso.service';
import type { Mesa, MesaRepository } from '../mesas/mesas.repository';
import type { ItemPedido, NovoItemPedido, Pedido, PedidoRepository } from './pedidos.repository';

interface Dependencias {
  mesaRepository: MesaRepository;
  comandaRepository: ComandaRepository;
  cardapioRepository: CardapioRepository;
  pedidoRepository: PedidoRepository;
  notificador: Notificador;
}

const pedidoNaoPermitido = (mensagem: string) =>
  new ConflitoDeEstado('PEDIDO_NAO_PERMITIDO', mensagem);

export function paraItemPedidoDTO(item: ItemPedido): ItemPedidoDTO {
  return { ...item, atualizadoEm: item.atualizadoEm.toISOString() };
}

export function paraPedidoDTO(pedido: Pedido): PedidoDTO {
  return {
    id: pedido.id,
    criadoEm: pedido.criadoEm.toISOString(),
    itens: pedido.itens.map(paraItemPedidoDTO),
  };
}

export function paraItemPreparoDTO(item: ItemPedido, pedido: Pedido, mesa: Mesa): ItemPreparoDTO {
  return {
    id: item.id,
    pedidoId: pedido.id,
    mesaNumero: mesa.numero,
    nomeProduto: item.nomeProduto,
    setorPreparo: item.setorPreparo,
    quantidade: item.quantidade,
    removidos: item.removidos,
    adicionais: item.adicionais.map((a) => a.nome),
    observacao: item.observacao,
    status: item.status,
    criadoEm: pedido.criadoEm.toISOString(),
    atualizadoEm: item.atualizadoEm.toISOString(),
  };
}

// UC03, UC04 — Personalizar item e realizar pedido (RF03–RF06, RN04, RN07, RNF10)
export function criarPedidosService(deps: Dependencias) {
  const { mesaRepository, comandaRepository, cardapioRepository, pedidoRepository, notificador } =
    deps;

  /** Converte cada item do carrinho em item de pedido com nome, setor e preço congelados. */
  function montarItens(entrada: CriarPedidoDTO['itens'], produtos: Map<string, Produto>) {
    // UC04-E2: todos os itens indisponíveis são apontados de uma vez, por posição no carrinho.
    const indisponiveis: Record<string, string> = {};
    entrada.forEach((item, indice) => {
      const produto = produtos.get(item.produtoId);
      if (!produto?.disponivel) {
        indisponiveis[`itens.${indice}.produtoId`] = produto
          ? `${produto.nome} está indisponível no momento.`
          : 'Este item não está mais no cardápio.';
      }
    });
    const nomes = Object.values(indisponiveis);
    if (nomes.length > 0) {
      throw new RegraDeNegocio('ITEM_INDISPONIVEL', nomes.join(' '), indisponiveis);
    }

    return entrada.map((item): NovoItemPedido => {
      const produto = produtos.get(item.produtoId)!;
      const removiveis = new Set(
        produto.ingredientes.filter((i) => i.removivel).map((i) => i.nome),
      );
      const removidos = [...new Set(item.removidos)];
      const adicionais = [...new Set(item.adicionaisIds)].map((id) =>
        produto.adicionais.find((a) => a.id === id),
      );

      if (removidos.some((nome) => !removiveis.has(nome)) || adicionais.includes(undefined)) {
        throw new RegraDeNegocio(
          'PERSONALIZACAO_INVALIDA',
          `A personalização de ${produto.nome} não é válida. Atualize o cardápio e tente de novo.`,
        );
      }
      const escolhidos = adicionais.map((a) => ({
        nome: a!.nome,
        precoCentavos: a!.precoCentavos,
      }));

      return {
        produtoId: produto.id,
        nomeProduto: produto.nome,
        setorPreparo: produto.setorPreparo, // RN07
        quantidade: item.quantidade,
        precoUnitCentavos: calcularPrecoUnitario(produto.precoCentavos, escolhidos), // RNF10
        removidos,
        adicionais: escolhidos,
        observacao: item.observacao ?? null,
      };
    });
  }

  function notificarSetores(pedido: Pedido, mesa: Mesa) {
    const porSetor = new Map<SetorPreparo, ItemPreparoDTO[]>();
    for (const item of pedido.itens) {
      const lista = porSetor.get(item.setorPreparo) ?? [];
      lista.push(paraItemPreparoDTO(item, pedido, mesa));
      porSetor.set(item.setorPreparo, lista);
    }
    for (const [setor, itens] of porSetor) {
      notificador.pedidoCriado(setor, {
        pedidoId: pedido.id,
        mesaNumero: mesa.numero,
        criadoEm: pedido.criadoEm.toISOString(),
        itens,
      });
    }
  }

  return {
    async criarPedido(token: string, { itens }: CriarPedidoDTO): Promise<PedidoDTO> {
      const mesa = await buscarMesaDoCliente(mesaRepository, token);
      const comanda = await comandaRepository.buscarNaoEncerradaDaMesa(mesa.id);
      if (!comanda) {
        throw pedidoNaoPermitido('Não há comanda aberta nesta mesa. Leia o QR Code novamente.');
      }
      if (comanda.status !== StatusComanda.ABERTA) {
        throw pedidoNaoPermitido(
          'A conta desta mesa está em fechamento. Não é possível fazer novos pedidos.',
        ); // RN04
      }

      const produtos = await cardapioRepository.buscarProdutosPorIds([
        ...new Set(itens.map((i) => i.produtoId)),
      ]);
      const novosItens = montarItens(itens, new Map(produtos.map((p) => [p.id, p])));

      const pedido = await pedidoRepository.registrar(comanda.id, novosItens);
      if (!pedido) {
        throw pedidoNaoPermitido(
          'A conta desta mesa está em fechamento. Não é possível fazer novos pedidos.',
        );
      }

      notificarSetores(pedido, mesa); // depois do commit (RN07)
      return paraPedidoDTO(pedido);
    },

    /** Pedidos da comanda atual da mesa, com o status de cada item (UC05). */
    async listarPedidos(token: string): Promise<PedidoDTO[]> {
      const mesa = await buscarMesaDoCliente(mesaRepository, token);
      const comanda = await comandaRepository.buscarNaoEncerradaDaMesa(mesa.id);
      if (!comanda) return [];
      return (await pedidoRepository.listarDaComanda(comanda.id)).map(paraPedidoDTO);
    },
  };
}

export type PedidosService = ReturnType<typeof criarPedidosService>;
