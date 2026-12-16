import { createBrowserRouter, createHashRouter, Navigate, type RouteObject } from 'react-router';
import { ErroDeRota } from './componentes/ErroDeRota';
import { Layout } from './componentes/Layout';
import { RotaAdmin } from './componentes/RotaAdmin';
import { RotaAutenticada } from './componentes/RotaAutenticada';
import { RotaFinanceira } from './componentes/RotaFinanceira';
import { RotaPublica } from './componentes/RotaPublica';
import { PaginaAdmin } from './paginas/admin/PaginaAdmin';
import { PaginaAlertas } from './paginas/alertas/PaginaAlertas';
import { PaginaCadastro } from './paginas/cadastro/PaginaCadastro';
import { PaginaComprometido } from './paginas/comprometido/PaginaComprometido';
import { PaginaConexoes } from './paginas/conexoes/PaginaConexoes';
import { PaginaConvite } from './paginas/convite/PaginaConvite';
import { PaginaEnvelopes } from './paginas/envelopes/PaginaEnvelopes';
import { PaginaEspaco } from './paginas/espaco/PaginaEspaco';
import { PaginaExtrato } from './paginas/extrato/PaginaExtrato';
import { PaginaLogin } from './paginas/login/PaginaLogin';
import { PaginaPainel } from './paginas/painel/PaginaPainel';
import { PaginaPrivacidade } from './paginas/privacidade/PaginaPrivacidade';

export const rotas: RouteObject[] = [
  {
    errorElement: <ErroDeRota />,
    children: [
      {
        element: <RotaPublica />,
        children: [
          { path: 'login', element: <PaginaLogin /> },
          { path: 'cadastro', element: <PaginaCadastro /> },
        ],
      },
      // Aberta com ou sem sessão: quem já tem conta aceita com o próprio token.
      { path: 'convite/:token', element: <PaginaConvite /> },
      {
        element: <RotaAutenticada />,
        children: [
          {
            element: <Layout />,
            children: [
              {
                element: <RotaFinanceira />,
                children: [
                  { index: true, element: <PaginaPainel /> },
                  { path: 'conexoes', element: <PaginaConexoes /> },
                  { path: 'comprometido', element: <PaginaComprometido /> },
                  { path: 'alertas', element: <PaginaAlertas /> },
                  { path: 'extrato', element: <PaginaExtrato /> },
                  { path: 'envelopes', element: <PaginaEnvelopes /> },
                  { path: 'espaco', element: <PaginaEspaco /> },
                  { path: 'privacidade', element: <PaginaPrivacidade /> },
                ],
              },
              {
                element: <RotaAdmin />,
                children: [{ path: 'admin', element: <PaginaAdmin /> }],
              },
            ],
          },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];

/** Por hash no modo demonstração (site estático em subcaminho); pelo histórico no completo. */
export function criarRoteador() {
  return import.meta.env.VITE_MODO === 'demo'
    ? createHashRouter(rotas)
    : createBrowserRouter(rotas);
}
