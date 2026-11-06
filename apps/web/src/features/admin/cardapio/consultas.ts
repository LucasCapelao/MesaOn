import type {
  AtualizarCategoriaDTO,
  AtualizarProdutoDTO,
  CategoriaDTO,
  CategoriaEntradaDTO,
  ProdutoDTO,
  ProdutoEntradaDTO,
} from '@mesaon/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api';

const CHAVE_CATEGORIAS = ['admin', 'categorias'] as const;
const CHAVE_PRODUTOS = ['admin', 'produtos'] as const;

export function useCategorias() {
  return useQuery({
    queryKey: CHAVE_CATEGORIAS,
    queryFn: () => api<CategoriaDTO[]>('/admin/categorias'),
  });
}

export function useProdutos(categoriaId: string | undefined) {
  return useQuery({
    queryKey: [...CHAVE_PRODUTOS, categoriaId],
    queryFn: () => api<ProdutoDTO[]>(`/admin/produtos?categoriaId=${categoriaId}`),
    enabled: categoriaId !== undefined,
  });
}

/** Produtos e categorias dependem uns dos outros (contagem), então invalidamos os dois. */
function useInvalidarCardapio() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: CHAVE_CATEGORIAS }),
      queryClient.invalidateQueries({ queryKey: CHAVE_PRODUTOS }),
    ]);
}

export function useSalvarCategoria() {
  const invalidar = useInvalidarCardapio();
  return useMutation({
    mutationFn: ({
      id,
      dados,
    }: {
      id?: string;
      dados: CategoriaEntradaDTO | AtualizarCategoriaDTO;
    }) =>
      id
        ? api<CategoriaDTO>(`/admin/categorias/${id}`, { metodo: 'PATCH', corpo: dados })
        : api<CategoriaDTO>('/admin/categorias', { metodo: 'POST', corpo: dados }),
    onSuccess: invalidar,
  });
}

export function useExcluirCategoria() {
  const invalidar = useInvalidarCardapio();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/admin/categorias/${id}`, { metodo: 'DELETE' }),
    onSuccess: invalidar,
  });
}

export function useSalvarProduto() {
  const invalidar = useInvalidarCardapio();
  return useMutation({
    mutationFn: ({ id, dados }: { id?: string; dados: ProdutoEntradaDTO | AtualizarProdutoDTO }) =>
      id
        ? api<ProdutoDTO>(`/admin/produtos/${id}`, { metodo: 'PATCH', corpo: dados })
        : api<ProdutoDTO>('/admin/produtos', { metodo: 'POST', corpo: dados }),
    onSuccess: invalidar,
  });
}

export function useAlterarDisponibilidade() {
  const invalidar = useInvalidarCardapio();
  return useMutation({
    mutationFn: ({ id, disponivel }: { id: string; disponivel: boolean }) =>
      api<ProdutoDTO>(`/admin/produtos/${id}/disponibilidade`, {
        metodo: 'PATCH',
        corpo: { disponivel },
      }),
    onSuccess: invalidar,
  });
}

export function useExcluirProduto() {
  const invalidar = useInvalidarCardapio();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/admin/produtos/${id}`, { metodo: 'DELETE' }),
    onSuccess: invalidar,
  });
}
