export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <div role="status" className="flex min-h-[50vh] items-center justify-center text-stone-500">
      {texto}
    </div>
  );
}
