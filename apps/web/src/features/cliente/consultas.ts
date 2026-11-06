import type {
  AcessoMesaDTO,
  CardapioDTO,
  ChamadoDTO,
  ItemPedidoEntradaDTO,
  PedidoDTO,
} from '@mesaon/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

export const chavesMesa = {
  acesso: (token: string, nomeReserva?: string) => ['mesa', token, 'acesso', nomeReserva] as const,
  cardapio: (token: string) => ['mesa', token, 'cardapio'] as const,
  pedidos: (token: string) => ['mesa', token, 'pedidos'] as const,
};

const base = (token: string) => `/mesas/${encodeURIComponent(token)}`;

/** UC01: abre ou retoma a comanda. Repetir é seguro (retoma a mesma comanda). */
export function useAcessoMesa(token: string, nomeReserva?: string) {
  return useQuery({
    queryKey: chavesMesa.acesso(token, nomeReserva),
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
