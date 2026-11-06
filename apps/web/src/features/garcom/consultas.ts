import type {
  ChamadoDTO,
  ContaDTO,
  ContaEncerradaDTO,
  FormaPagamento,
  ItemPreparoDTO,
  MesaResumoDTO,
  PainelGarcomDTO,
} from '@mesaon/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

export const CHAVE_PAINEL_GARCOM = ['garcom', 'painel'] as const;
export const CHAVE_MAPA_MESAS = ['mesas', 'mapa'] as const;

export function usePainelGarcom() {
  return useQuery({
    queryKey: CHAVE_PAINEL_GARCOM,
    queryFn: () => api<PainelGarcomDTO>('/garcom/painel'),
  });
}

export function useMapaMesas() {
  return useQuery({ queryKey: CHAVE_MAPA_MESAS, queryFn: () => api<MesaResumoDTO[]>('/mesas') });
}

function useAcaoDoPainel<T>(executar: (id: string) => Promise<T>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: executar,
    // ['garcom'] cobre o painel e a conta aberta na tela de encerramento.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['garcom'] }),
        queryClient.invalidateQueries({ queryKey: CHAVE_MAPA_MESAS }),
      ]),
  });
}

/** UC11 — Atender chamado. */
export const useAtenderChamado = () =>
  useAcaoDoPainel((id) => api<ChamadoDTO>(`/chamados/${id}/atender`, { metodo: 'PATCH' }));

/** UC12 — Confirmar entrega. */
export const useEntregarItem = () =>
  useAcaoDoPainel((id) => api<ItemPreparoDTO>(`/itens/${id}/entregar`, { metodo: 'PATCH' }));

/** UC13-E1 — Cancelar item ainda Recebido. */
export const useCancelarItemGarcom = () =>
  useAcaoDoPainel((id) => api<ItemPreparoDTO>(`/itens/${id}/cancelar`, { metodo: 'PATCH' }));

/** UC14 — Mesa limpa. */
export const useLiberarMesa = () =>
  useAcaoDoPainel((id) => api<MesaResumoDTO>(`/mesas/${id}/liberar`, { metodo: 'PATCH' }));

/** A mesa vem do QR Code lido ou do chamado escolhido na lista (UC13-A1). */
export type IdentificacaoConta = { tokenMesa: string } | { comandaId: string };

/** UC13 passo 4 — resumo da conta para o garçom. */
export function useContaGarcom(id: IdentificacaoConta | null) {
  return useQuery({
    queryKey: ['garcom', 'conta', id],
    queryFn: () =>
      api<ContaDTO>(
        id && 'tokenMesa' in id
          ? `/garcom/mesas/${encodeURIComponent(id.tokenMesa)}/conta`
          : `/garcom/comandas/${encodeURIComponent(id!.comandaId)}/conta`,
      ),
    enabled: id !== null,
    retry: false,
  });
}

/** UC13 — Encerrar conta (RN09, RN10). */
export function useEncerrarConta() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dados: IdentificacaoConta & { formaPagamento: FormaPagamento }) =>
      api<ContaEncerradaDTO>('/comandas/encerrar', { metodo: 'POST', corpo: dados }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: CHAVE_PAINEL_GARCOM }),
        queryClient.invalidateQueries({ queryKey: CHAVE_MAPA_MESAS }),
      ]),
  });
}
