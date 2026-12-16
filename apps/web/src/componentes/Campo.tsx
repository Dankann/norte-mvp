import { useId, type InputHTMLAttributes } from 'react';

export interface CampoProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  rotulo: string;
  erro?: string;
  dica?: string;
}

export const CLASSES_ENTRADA =
  'block w-full rounded-lg border bg-cartao px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 sm:text-sm';

export function Campo({ rotulo, erro, dica, className = '', ...entrada }: CampoProps) {
  const id = useId();
  const idDica = `${id}-dica`;
  const idErro = `${id}-erro`;
  const descricao = [dica ? idDica : null, erro ? idErro : null].filter(Boolean).join(' ');

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
        {rotulo}
      </label>
      <input
        id={id}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricao || undefined}
        className={`${CLASSES_ENTRADA} ${erro ? 'border-saida-texto' : 'border-slate-300'}`}
        {...entrada}
      />
      {dica && (
        <p id={idDica} className="mt-1 text-xs text-slate-500">
          {dica}
        </p>
      )}
      {erro && (
        <p id={idErro} className="mt-1 text-sm text-saida-texto">
          {erro}
        </p>
      )}
    </div>
  );
}
