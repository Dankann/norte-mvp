import type { ReactNode } from 'react';

export interface EstadoVazioProps {
  titulo: string;
  descricao?: ReactNode;
  acao?: ReactNode;
}

export function EstadoVazio({ titulo, descricao, acao }: EstadoVazioProps) {
  return (
    <div className="rounded-cartao border border-dashed border-slate-300 bg-cartao px-4 py-10 text-center">
      <p className="text-base font-semibold text-slate-900">{titulo}</p>
      {descricao && <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">{descricao}</p>}
      {acao && <div className="mt-4 flex justify-center">{acao}</div>}
    </div>
  );
}
