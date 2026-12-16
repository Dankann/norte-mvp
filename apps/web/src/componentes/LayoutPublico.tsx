import type { ReactNode } from 'react';

export interface LayoutPublicoProps {
  titulo: string;
  descricao?: string;
  children: ReactNode;
}

/** Moldura das telas sem sessão: login, cadastro e aceite de convite. */
export function LayoutPublico({ titulo, descricao, children }: LayoutPublicoProps) {
  return (
    <main className="flex min-h-screen items-start justify-center px-4 py-10 sm:items-center">
      <div className="w-full max-w-md">
        <p className="mb-6 text-center text-2xl font-semibold tracking-tight text-marca">Norte</p>
        <div className="rounded-cartao border border-slate-200 bg-cartao p-6 shadow-sm">
          <h1 className="text-xl font-semibold text-slate-900">{titulo}</h1>
          {descricao && <p className="mt-1 text-sm text-slate-600">{descricao}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </main>
  );
}
