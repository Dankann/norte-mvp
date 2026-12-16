import { useRouteError } from 'react-router';
import { EstadoErro } from './EstadoErro';

/** Erro inesperado ao montar uma tela. */
export function ErroDeRota() {
  const erro = useRouteError();
  return (
    <div className="mx-auto max-w-md p-4">
      <EstadoErro
        erro={erro}
        titulo="Algo deu errado nesta tela."
        aoTentarDeNovo={() => window.location.reload()}
      />
    </div>
  );
}
