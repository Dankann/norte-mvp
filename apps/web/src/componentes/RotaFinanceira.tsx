import { Navigate, Outlet } from 'react-router';
import { useMe } from '../api/useAutenticacao';

/** Telas com dado financeiro. O administrador não as vê (R13) e vai para a administração. */
export function RotaFinanceira() {
  const { data: me } = useMe();
  if (!me) {
    return null;
  }
  if (me.usuario.papelSistema === 'ADMIN') {
    return <Navigate to="/admin" replace />;
  }
  return <Outlet />;
}
