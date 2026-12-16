import type { AlertaResposta, MeResposta, Paginado, ResumoResposta } from '@norte/domain';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import { rotas } from '../rotas';

export function responderJson(status: number, corpo?: unknown): Response {
  if (corpo === undefined) {
    return new Response(null, { status });
  }
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

type Rotas = Record<string, () => Response>;

/**
 * Troca o `fetch` global por respostas fixas, escolhidas por método e caminho depois de `/api/v1`,
 * como `'GET /me'`. Chamada sem resposta cadastrada falha o teste.
 */
export function simularApi(respostas: Rotas) {
  const simulado = vi.fn(async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(entrada), 'http://localhost');
    const caminho = url.pathname.replace(/^.*\/api\/v1/, '');
    const chave = `${init?.method ?? 'GET'} ${caminho}`;
    const responder = respostas[chave];
    if (!responder) {
      throw new Error(`Chamada não simulada: ${chave}`);
    }
    return responder();
  });
  vi.stubGlobal('fetch', simulado);
  return simulado;
}

/** Monta as rotas da aplicação em memória, começando em `caminho`. */
export function renderizarRotas(caminho: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const roteador = createMemoryRouter(rotas, { initialEntries: [caminho] });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={roteador} />
    </QueryClientProvider>,
  );
  return { roteador, queryClient };
}

export const ME_CAMILA: MeResposta = {
  usuario: {
    id: 'u-camila',
    nome: 'Camila Duarte',
    email: 'camila@norte.example',
    papelSistema: 'USUARIO',
    status: 'ATIVO',
    criadoEm: '2026-12-15T12:00:00.000Z',
  },
  espaco: {
    id: 'e-camila',
    nome: 'Espaço de Camila',
    plano: 'NORTE_PLUS',
    papel: 'TITULAR',
    criadoEm: '2026-12-15T12:00:00.000Z',
  },
};

export const ME_ADMIN: MeResposta = {
  usuario: {
    id: 'u-admin',
    nome: 'Admin Norte',
    email: 'admin@norte.example',
    papelSistema: 'ADMIN',
    status: 'ATIVO',
    criadoEm: '2026-12-15T12:00:00.000Z',
  },
  espaco: null,
};

export const RESUMO_CAMILA: ResumoResposta = {
  saldoConsolidadoCentavos: 3625000,
  porInstituicao: [{ instituicaoId: 'i-solario', nome: 'Banco Solário', saldoCentavos: 1030000 }],
  porTipo: [{ tipo: 'CORRENTE', saldoCentavos: 295000 }],
  cartoes: [],
  comprometido30Centavos: 170150,
  livreParaGastarCentavos: 124850,
  conexoesDesatualizadas: 0,
};

export const SEM_ALERTAS: Paginado<AlertaResposta> = {
  itens: [],
  pagina: 1,
  tamanho: 100,
  total: 0,
};
