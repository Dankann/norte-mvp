import { Navigate, Outlet, useLocation } from 'react-router';
import { useToken } from '../api/sessao';
import { useMe } from '../api/useAutenticacao';
import { Carregando } from './Carregando';
import { EstadoErro } from './EstadoErro';

/** Sem token vai para o login. Com token, espera `GET /me` antes de mostrar a área logada. */
export function RotaAutenticada() {
  const token = useToken();
  const location = useLocation();
  const me = useMe();

  if (!token) {
    return <Navigate to="/login" replace state={{ de: location.pathname }} />;
  }
  if (me.isPending) {
    return <Carregando rotulo="Abrindo sua sessão…" />;
  }
  if (me.isError) {
    return (
      <div className="mx-auto max-w-md p-4">
        <EstadoErro erro={me.error} aoTentarDeNovo={() => void me.refetch()} />
      </div>
    );
  }
  return <Outlet />;
}
