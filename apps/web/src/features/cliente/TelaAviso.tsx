import type { ButtonHTMLAttributes, ReactNode } from 'react';

/** Tela cheia para situações em que o cliente não pode seguir (QR inválido, mesa em limpeza…). */
export function TelaAviso({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col justify-center gap-4 bg-white px-6 py-10 text-tinta">
      <p className="text-sm font-semibold text-mesa-700">MesaOn</p>
      <h1 className="text-2xl font-bold">{titulo}</h1>
      <div className="flex flex-col gap-4 text-tinta-suave">{children}</div>
    </main>
  );
}

export function BotaoMesa({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`rounded-xl bg-mesa-700 px-5 py-3 text-base font-semibold text-white hover:bg-mesa-800 disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}
