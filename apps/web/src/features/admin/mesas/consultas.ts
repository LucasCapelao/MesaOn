import type { AtualizarMesaDTO, MesaDTO, MesaEntradaDTO } from '@mesaon/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, apiArquivo } from '../../../lib/api';

const CHAVE = ['admin', 'mesas'] as const;

export function useMesas() {
  return useQuery({ queryKey: CHAVE, queryFn: () => api<MesaDTO[]>('/admin/mesas') });
}

/** QR Code em SVG. A chave inclui o token: regenerar o QR Code busca a imagem nova. */
export function qrCodeSvgQuery(mesa: Pick<MesaDTO, 'id' | 'token'>) {
  return {
    queryKey: ['admin', 'qrcode', mesa.id, mesa.token],
    queryFn: async () => (await apiArquivo(`/admin/mesas/${mesa.id}/qrcode?formato=svg`)).text(),
    staleTime: Infinity,
  };
}

export function useQrCodeSvg(mesa: Pick<MesaDTO, 'id' | 'token'>) {
  return useQuery(qrCodeSvgQuery(mesa));
}

export function useSalvarMesa() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dados }: { id?: string; dados: MesaEntradaDTO | AtualizarMesaDTO }) =>
      id
        ? api<MesaDTO>(`/admin/mesas/${id}`, { metodo: 'PATCH', corpo: dados })
        : api<MesaDTO>('/admin/mesas', { metodo: 'POST', corpo: dados }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}

/** Desativar usa DELETE (exclusão lógica); reativar usa PATCH { ativa: true }. */
export function useAlterarAtiva() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ativa }: { id: string; ativa: boolean }) => {
      if (ativa) await api(`/admin/mesas/${id}`, { metodo: 'PATCH', corpo: { ativa: true } });
      else await api(`/admin/mesas/${id}`, { metodo: 'DELETE' });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}

export function useRegenerarQrCode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<MesaDTO>(`/admin/mesas/${id}/qrcode/regenerar`, { metodo: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}
