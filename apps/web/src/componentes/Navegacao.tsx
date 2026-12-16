import { NavLink } from 'react-router';

export interface ItemNavegacao {
  rotulo: string;
  caminho: string;
  /** Contagem ao lado do rótulo, como os alertas não lidos. */
  contagem?: number;
  descricaoContagem?: string;
}

export interface NavegacaoProps {
  itens: readonly ItemNavegacao[];
  aoNavegar?: () => void;
}

export function Navegacao({ itens, aoNavegar }: NavegacaoProps) {
  return (
    <nav aria-label="Principal">
      <ul className="space-y-1">
        {itens.map((item) => (
          <li key={item.caminho}>
            <NavLink
              to={item.caminho}
              end={item.caminho === '/'}
              onClick={aoNavegar}
              className={({ isActive }) =>
                `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? 'bg-marca/10 text-marca' : 'text-slate-700 hover:bg-slate-100'
                }`
              }
            >
              {item.rotulo}
              {item.contagem !== undefined && item.contagem > 0 && (
                <span className="ml-auto rounded-full bg-saida-texto px-2 py-0.5 text-xs font-semibold text-white">
                  {item.contagem}
                  {item.descricaoContagem && (
                    <span className="sr-only"> {item.descricaoContagem}</span>
                  )}
                </span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
