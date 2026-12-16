import { useId, type SelectHTMLAttributes } from 'react';
import { CLASSES_ENTRADA } from './Campo';

export interface OpcaoSelecao {
  valor: string;
  rotulo: string;
}

export interface CampoSelecaoProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  rotulo: string;
  opcoes: readonly OpcaoSelecao[];
  erro?: string;
  /** Primeira opção, com valor vazio, como "Todas as contas". */
  opcaoVazia?: string;
}

export function CampoSelecao({
  rotulo,
  opcoes,
  erro,
  opcaoVazia,
  className = '',
  ...selecao
}: CampoSelecaoProps) {
  const id = useId();
  const idErro = `${id}-erro`;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
        {rotulo}
      </label>
      <select
        id={id}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? idErro : undefined}
        className={`${CLASSES_ENTRADA} ${erro ? 'border-saida-texto' : 'border-slate-300'}`}
        {...selecao}
      >
        {opcaoVazia !== undefined && <option value="">{opcaoVazia}</option>}
        {opcoes.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </select>
      {erro && (
        <p id={idErro} className="mt-1 text-sm text-saida-texto">
          {erro}
        </p>
      )}
    </div>
  );
}
