import type { ButtonHTMLAttributes } from 'react';

const variantes = {
  primario: 'bg-amber-700 text-white hover:bg-amber-800 disabled:bg-amber-700/50',
  secundario:
    'border border-stone-300 bg-white text-stone-800 hover:bg-stone-50 disabled:opacity-50',
  perigo: 'border border-red-200 bg-white text-red-700 hover:bg-red-50 disabled:opacity-50',
};

interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: keyof typeof variantes;
}

export function Botao({
  variante = 'primario',
  className = '',
  type = 'button',
  ...props
}: BotaoProps) {
  return (
    <button
      type={type}
      className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${variantes[variante]} ${className}`}
      {...props}
    />
  );
}
