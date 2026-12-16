import type { ReactNode } from 'react';

export type TomSelo = 'neutro' | 'marca' | 'entrada' | 'atencao' | 'saida';

// O âmbar nunca é cor de texto: no tom de atenção ele fica no marcador e no fundo.
const CLASSES_TOM: Record<TomSelo, { selo: string; marcador: string }> = {
  neutro: { selo: 'bg-slate-100 text-slate-700', marcador: 'bg-slate-400' },
  marca: { selo: 'bg-marca/10 text-marca', marcador: 'bg-marca' },
  entrada: { selo: 'bg-entrada/10 text-entrada-texto', marcador: 'bg-entrada' },
  atencao: { selo: 'bg-atencao/15 text-slate-800', marcador: 'bg-atencao' },
  saida: { selo: 'bg-saida/10 text-saida-texto', marcador: 'bg-saida' },
};

export interface SeloStatusProps {
  tom?: TomSelo;
  children: ReactNode;
}

/** Selo com marcador e texto, para que a cor nunca seja o único sinal do estado. */
export function SeloStatus({ tom = 'neutro', children }: SeloStatusProps) {
  const classes = CLASSES_TOM[tom];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${classes.selo}`}
    >
      <span aria-hidden="true" className={`size-1.5 rounded-full ${classes.marcador}`} />
      {children}
    </span>
  );
}
