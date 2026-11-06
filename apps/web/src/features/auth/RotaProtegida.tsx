import type { Perfil } from '@mesaon/shared';
import { Navigate, Outlet, useLocation } from 'react-router';
import { Carregando } from '../../components/Carregando';
import { DESTINO_POR_PERFIL } from './destinos';
import { useAuth } from './useAuth';

/** Exige funcionário logado com um dos perfis; senão, manda para o login ou para a tela do perfil. */
export function RotaProtegida({ perfis }: { perfis: readonly Perfil[] }) {
  const { usuario, carregando } = useAuth();
  const location = useLocation();

  if (carregando) return <Carregando />;
  if (!usuario) return <Navigate to="/login" replace state={{ de: location.pathname }} />;
  if (!perfis.includes(usuario.perfil))
    return <Navigate to={DESTINO_POR_PERFIL[usuario.perfil]} replace />;

  return <Outlet />;
}
