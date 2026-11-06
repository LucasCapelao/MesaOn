import { Perfil } from '@mesaon/shared';

/** Tela inicial de cada perfil após o login. */
export const DESTINO_POR_PERFIL: Record<Perfil, string> = {
  ADMIN: '/admin',
  GARCOM: '/garcom',
  COZINHA: '/preparo',
  BAR: '/preparo',
  RECEPCAO: '/recepcao',
};

/** Perfis com acesso a cada área (espelha as permissões da API, docs/05-api.md). */
export const PERFIS_POR_AREA = {
  preparo: [Perfil.COZINHA, Perfil.BAR, Perfil.ADMIN],
  garcom: [Perfil.GARCOM],
  recepcao: [Perfil.RECEPCAO, Perfil.ADMIN],
  admin: [Perfil.ADMIN],
} satisfies Record<string, Perfil[]>;

/** Para onde ir depois do login: a página pedida antes, se o perfil tiver acesso, ou a tela do perfil. */
export function destinoAposLogin(perfil: Perfil, caminhoPedido?: unknown): string {
  if (typeof caminhoPedido === 'string') {
    const area = caminhoPedido.split('/')[1] as keyof typeof PERFIS_POR_AREA;
    const perfis: readonly Perfil[] | undefined = PERFIS_POR_AREA[area];
    if (perfis?.includes(perfil)) return caminhoPedido;
  }
  return DESTINO_POR_PERFIL[perfil];
}
