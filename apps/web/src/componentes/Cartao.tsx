import type { ReactNode } from 'react';

export interface CartaoProps {
  titulo?: string;
  /** Botões ou links ao lado do título. */
  acoes?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Cartao({ titulo, acoes, className = '', children }: CartaoProps) {
  return (
    <section
      className={`rounded-cartao border border-slate-200 bg-cartao p-4 shadow-sm sm:p-6 ${className}`}
    >
      {(titulo || acoes) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {titulo && <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>}
          {acoes}
        </div>
      )}
      {children}
    </section>
  );
}
