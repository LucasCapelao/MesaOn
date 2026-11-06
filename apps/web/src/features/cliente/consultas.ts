import {
  StatusComanda,
  type AcessoMesaDTO,
  type CardapioDTO,
  type ChamadoDTO,
  type ContaDTO,
  type ItemPedidoEntradaDTO,
  type PedidoDTO,
} from '@mesaon/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

export const chavesMesa = {
  acesso: (token: string, nomeReserva?: string) => ['mesa', token, 'acesso', nomeReserva] as const,
  cardapio: (token: string) => ['mesa', token, 'cardapio'] as const,
  pedidos: (token: string) => ['mesa', token, 'pedidos'] as const,
  conta: (token: string) => ['mesa', token, 'conta'] as const,
  /** Tudo da mesa: removido quando a conta é encerrada (UC13). */
  mesa: (token: string) => ['mesa', token] as const,
};

const base = (token: string) => `/mesas/${encodeURIComponent(token)}`;

/**
 * UC01: abre ou retoma a comanda. Não é refeito ao reconectar o socket: se a conta foi
 * encerrada nesse meio-tempo, repetir abriria outra comanda para quem já foi embora (ver
 * `entrar:mesa` em LayoutMesa).
 */
export function useAcessoMesa(token: string, nomeReserva: string | undefined, ativo: boolean) {
  return useQuery({
    queryKey: chavesMesa.acesso(token, nomeReserva),
    enabled: ativo,
    meta: { naoRecarregarAoReconectar: true },
    queryFn: () =>
      api<AcessoMesaDTO>(`${base(token)}/acesso`, {
        metodo: 'POST',
        corpo: nomeReserva ? { nomeReserva } : {},
      }),
    retry: false,
    staleTime: Infinity,
  });
}

export function useCardapio(token: string) {
  return useQuery({
    queryKey: chavesMesa.cardapio(token),
    queryFn: () => api<CardapioDTO>(`${base(token)}/cardapio`),
    staleTime: 60_000,
  });
}

/** UC05. Atualizado pelos eventos `item:status` da sala da mesa (ver LayoutMesa). */
export function usePedidos(token: string) {
  return useQuery({
    queryKey: chavesMesa.pedidos(token),
    queryFn: () => api<PedidoDTO[]>(`${base(token)}/pedidos`),
  });
}

/** RF08, RN05: cancelar item enquanto Recebido. */
export function useCancelarItem(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (itemId: string) =>
      api<void>(`${base(token)}/itens/${encodeURIComponent(itemId)}`, { metodo: 'DELETE' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: chavesMesa.pedidos(token) }),
  });
}

export function useEnviarPedido(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (itens: ItemPedidoEntradaDTO[]) =>
      api<PedidoDTO>(`${base(token)}/pedidos`, { metodo: 'POST', corpo: { itens } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesMesa.pedidos(token) }),
  });
}

/** UC06 — Chamar garçom. Chamar de novo devolve o mesmo chamado aberto. */
export function useChamarGarcom(token: string) {
  return useMutation({
    mutationFn: () => api<ChamadoDTO>(`${base(token)}/chamados`, { metodo: 'POST' }),
  });
}

/** UC07 — Consultar conta. Os itens chegam com status; `item:status` recarrega (LayoutMesa). */
export function useConta(token: string) {
  return useQuery({
    queryKey: chavesMesa.conta(token),
    queryFn: () => api<ContaDTO>(`${base(token)}/conta`),
  });
}

/** UC08 — Pedir a conta. Depois disso a comanda não aceita pedidos (RN04). */
export function useSolicitarFechamento(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<ContaDTO>(`${base(token)}/fechamento`, { metodo: 'POST' }),
    onSuccess: (conta) => {
      queryClient.setQueryData(chavesMesa.conta(token), conta);
      queryClient.setQueriesData<AcessoMesaDTO>(
        { queryKey: ['mesa', token, 'acesso'] },
        (acesso) =>
          acesso && {
            ...acesso,
            comanda: { ...acesso.comanda, status: StatusComanda.FECHAMENTO_SOLICITADO },
          },
      );
    },
  });
}
