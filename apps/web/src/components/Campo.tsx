import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

const classeControle =
  'w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900 shadow-sm outline-none ' +
  'focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20 aria-invalid:border-red-500';

interface BaseProps {
  rotulo: string;
  erro?: string;
  dica?: string;
}

function Envoltorio({
  id,
  rotulo,
  erro,
  dica,
  children,
}: BaseProps & { id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-stone-700">
        {rotulo}
      </label>
      {children}
      {erro ? (
        <p id={`${id}-erro`} className="text-sm text-red-600">
          {erro}
        </p>
      ) : (
        dica && <p className="text-xs text-stone-500">{dica}</p>
      )}
    </div>
  );
}

export function CampoTexto({
  rotulo,
  erro,
  dica,
  ...props
}: BaseProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Envoltorio id={id} rotulo={rotulo} erro={erro} dica={dica}>
      <input
        id={id}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? `${id}-erro` : undefined}
        className={classeControle}
        {...props}
      />
    </Envoltorio>
  );
}

export function CampoSelecao({
  rotulo,
  erro,
  dica,
  children,
  ...props
}: BaseProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Envoltorio id={id} rotulo={rotulo} erro={erro} dica={dica}>
      <select id={id} aria-invalid={erro ? true : undefined} className={classeControle} {...props}>
        {children}
      </select>
    </Envoltorio>
  );
}

export function CampoAreaTexto({
  rotulo,
  erro,
  dica,
  ...props
}: BaseProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Envoltorio id={id} rotulo={rotulo} erro={erro} dica={dica}>
      <textarea
        id={id}
        rows={3}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? `${id}-erro` : undefined}
        className={classeControle}
        {...props}
      />
    </Envoltorio>
  );
}

export function CampoMarcacao({
  rotulo,
  ...props
}: { rotulo: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-stone-700">
      <input type="checkbox" className="size-4 accent-amber-700" {...props} />
      {rotulo}
    </label>
  );
}
