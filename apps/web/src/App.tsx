import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import { criarQueryClient } from './api/consultas';
import { criarRoteador } from './rotas';

const queryClient = criarQueryClient();
const roteador = criarRoteador();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={roteador} />
    </QueryClientProvider>
  );
}
