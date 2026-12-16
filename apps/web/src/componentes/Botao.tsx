import type { ButtonHTMLAttributes } from 'react';

export type VarianteBotao = 'primaria' | 'secundaria' | 'perigo' | 'fantasma';

const CLASSES_VARIANTE: Record<VarianteBotao, string> = {
  primaria: 'bg-marca text-white hover:bg-marca/90',
  secundaria: 'border border-slate-300 bg-cartao text-slate-800 hover:bg-slate-50',
  perigo: 'bg-saida-texto text-white hover:bg-saida-texto/90',
  fantasma: 'text-slate-700 hover:bg-slate-100',
};

export interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBotao;
  /** Desabilita o botão e anuncia que a ação está em andamento. */
  carregando?: boolean;
}

export function Botao({
  variante = 'primaria',
  carregando = false,
  type = 'button',
  disabled,
  className = '',
  children,
  ...resto
}: BotaoProps) {
  return (
    <button
      type={type}
      disabled={disabled || carregando}
      aria-busy={carregando || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${CLASSES_VARIANTE[variante]} ${className}`}
      {...resto}
    >
      {carregando && (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </button>
  );
}
