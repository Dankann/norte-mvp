import { Navigate, Outlet } from 'react-router';
import { useMe } from '../api/useAutenticacao';

/** Administração, só para `papelSistema` `ADMIN`. */
export function RotaAdmin() {
  const { data: me } = useMe();
  if (!me) {
    return null;
  }
  if (me.usuario.papelSistema !== 'ADMIN') {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}
