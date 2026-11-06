import type { ReactNode } from 'react';

interface PlaceholderProps {
  titulo: string;
  perfil: string;
  children?: ReactNode;
}

export function Placeholder({ titulo, perfil, children }: PlaceholderProps) {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col justify-center gap-3 p-6">
      <p className="text-sm font-semibold uppercase tracking-wide text-amber-700">
        MesaOn · {perfil}
      </p>
      <h1 className="text-3xl font-bold text-stone-900">{titulo}</h1>
      <p className="text-stone-600">Em construção.</p>
      {children}
    </main>
  );
}
