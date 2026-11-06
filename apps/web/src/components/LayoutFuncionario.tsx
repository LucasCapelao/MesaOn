import { ROTULO_PERFIL } from '@mesaon/shared';
import { Outlet } from 'react-router';
import { useAuth } from '../features/auth/useAuth';
import { SocketProvider } from '../features/tempoReal/SocketProvider';
import { lerToken } from '../lib/sessao';

/** Cabeçalho comum das telas de funcionário, com o usuário logado e o botão Sair. */
export function LayoutFuncionario() {
  const { usuario, sair } = useAuth();

  return (
    <div className="min-h-screen bg-stone-100 print:bg-white">
      <header className="flex items-center justify-between gap-4 border-b border-stone-200 bg-white px-4 py-3 print:hidden">
        <span className="font-bold text-amber-700">MesaOn</span>
        {usuario && (
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-right sm:block">
              <span className="block font-medium text-stone-900">{usuario.nome}</span>
              <span className="block text-xs text-stone-500">{ROTULO_PERFIL[usuario.perfil]}</span>
            </span>
            <button
              type="button"
              onClick={sair}
              className="rounded-lg border border-stone-300 px-3 py-1.5 font-medium text-stone-700 hover:bg-stone-50"
            >
              Sair
            </button>
          </div>
        )}
      </header>
      {/* Conexão em tempo real do funcionário: entra nas salas do perfil (docs/06). */}
      <SocketProvider token={lerToken() ?? undefined}>
        <Outlet />
      </SocketProvider>
    </div>
  );
}
