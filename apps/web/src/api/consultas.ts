import { QueryClient, type QueryKey } from '@tanstack/react-query';
import { ErroApi } from './cliente';

export function criarQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Erro de regra (4xx) não muda tentando de novo; falha de rede ou 5xx ganha mais uma chance.
        retry: (tentativas, erro) =>
          tentativas < 1 && !(erro instanceof ErroApi && erro.status >= 400 && erro.status < 500),
      },
      mutations: { retry: false },
    },
  });
}

export const chaves = {
  me: ['me'],
  instituicoes: ['instituicoes'],
  categorias: ['categorias'],
  conexoes: ['conexoes'],
  contas: ['contas'],
  resumo: ['resumo'],
  comprometido: ['comprometido'],
  alertas: ['alertas'],
  transacoes: ['transacoes'],
  envelopes: ['envelopes'],
  espaco: ['espaco'],
  auditoria: ['auditoria'],
  admin: ['admin'],
} as const satisfies Record<string, QueryKey>;

/**
 * Escritas que mudam dado financeiro (conectar, sincronizar, renovar, revogar, reclassificar e
 * alterar envelope) invalidam resumo, comprometido, envelopes e alertas, além da própria lista.
 */
export async function invalidarDadosFinanceiros(
  queryClient: QueryClient,
  ...outras: QueryKey[]
): Promise<void> {
  const afetadas: QueryKey[] = [
    chaves.resumo,
    chaves.comprometido,
    chaves.envelopes,
    chaves.alertas,
    ...outras,
  ];
  await Promise.all(afetadas.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}
