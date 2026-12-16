import { Navigate, Outlet, useLocation } from 'react-router';
import { useToken } from '../api/sessao';

interface EstadoDeOrigem {
  de?: string;
}

/** Login e cadastro. Com sessão aberta, volta para onde o usuário estava ou para o início. */
export function RotaPublica() {
  const token = useToken();
  const location = useLocation();
  if (token) {
    const origem = (location.state as EstadoDeOrigem | null)?.de;
    return <Navigate to={origem ?? '/'} replace />;
  }
  return <Outlet />;
}
