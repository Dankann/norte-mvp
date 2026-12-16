import type { ReactNode } from 'react';
import { Icone, type NomeIcone } from './Icone';

export type TomAviso = 'informacao' | 'atencao' | 'perigo' | 'sucesso';

const ESTILOS: Record<TomAviso, { borda: string; icone: NomeIcone; corIcone: string }> = {
  informacao: { borda: 'border-l-marca', icone: 'informacao', corIcone: 'text-marca' },
  atencao: { borda: 'border-l-atencao', icone: 'atencao', corIcone: 'text-atencao' },
  perigo: { borda: 'border-l-saida', icone: 'erro', corIcone: 'text-saida' },
  sucesso: { borda: 'border-l-entrada', icone: 'sucesso', corIcone: 'text-entrada' },
};

export interface AvisoProps {
  tom?: TomAviso;
  titulo?: string;
  acao?: ReactNode;
  children?: ReactNode;
}

/** Aviso em bloco. O de perigo é anunciado na hora (`role="alert"`); os outros, com calma. */
export function Aviso({ tom = 'informacao', titulo, acao, children }: AvisoProps) {
  const estilo = ESTILOS[tom];
  return (
    <div
      role={tom === 'perigo' ? 'alert' : 'status'}
      className={`flex gap-3 rounded-cartao border border-l-4 border-slate-200 bg-cartao p-4 text-sm text-slate-800 ${estilo.borda}`}
    >
      <Icone nome={estilo.icone} className={`size-5 shrink-0 ${estilo.corIcone}`} />
      <div className="min-w-0 flex-1">
        {titulo && <p className="font-semibold text-slate-900">{titulo}</p>}
        {children && <div className={titulo ? 'mt-1' : ''}>{children}</div>}
        {acao && <div className="mt-3">{acao}</div>}
      </div>
    </div>
  );
}
