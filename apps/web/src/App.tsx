import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { RouterProvider } from 'react-router';
import { criarQueryClient } from './api/consultas';
import { criarRoteador } from './rotas';

const queryClient = criarQueryClient();
const roteador = criarRoteador();

/** `extras` fica junto das rotas, com o mesmo cache: o modo demonstração põe ali o botão de reinício. */
export function App({ extras }: { extras?: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={roteador} />
      {extras}
    </QueryClientProvider>
  );
}
