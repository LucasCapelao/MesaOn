import { NavLink, Outlet } from 'react-router';

const abas = [
  { para: 'usuarios', rotulo: 'Usuários', pronta: true },
  { para: 'cardapio', rotulo: 'Cardápio', pronta: false },
  { para: 'mesas', rotulo: 'Mesas', pronta: false },
];

export function LayoutAdmin() {
  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <h1 className="text-2xl font-bold text-stone-900">Administração</h1>
      <nav
        className="mt-4 flex gap-1 border-b border-stone-200"
        aria-label="Seções da administração"
      >
        {abas.map((aba) =>
          aba.pronta ? (
            <NavLink
              key={aba.para}
              to={aba.para}
              className={({ isActive }) =>
                `-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
                  isActive
                    ? 'border-amber-700 text-amber-800'
                    : 'border-transparent text-stone-600 hover:text-stone-900'
                }`
              }
            >
              {aba.rotulo}
            </NavLink>
          ) : (
            <span
              key={aba.para}
              title="Disponível em breve"
              className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium text-stone-400"
            >
              {aba.rotulo}
            </span>
          ),
        )}
      </nav>
      <div className="mt-6">
        <Outlet />
      </div>
    </div>
  );
}
