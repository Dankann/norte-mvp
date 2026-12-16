// @vitest-environment node
// Contrato com a API (etapa 8): os handlers executam os cenários de `@norte/fixtures/contrato` e
// conferem as respostas com `respostas.json`, o mesmo arquivo que a API real, com o banco em
// memória, confere em `apps/api/src/testes/contrato.spec.ts`.
import {
  AGORA_DO_CONTRATO,
  CENARIOS_CONTRATO,
  RESPOSTAS_CONTRATO,
  executarCenario,
} from '@norte/fixtures/contrato';
import { setupServer } from 'msw/node';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Demonstracao } from './demonstracao';
import { criarHandlers } from './handlers';
import { BASE, criarContador, tokenDe } from './testes/servidor';

describe('contrato dos handlers com os cenários compartilhados com a API', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('a API gravou as respostas de todos os cenários', () => {
    expect(Object.keys(RESPOSTAS_CONTRATO)).toEqual(
      CENARIOS_CONTRATO.map((cenario) => cenario.nome),
    );
  });

  it.each(CENARIOS_CONTRATO.map((cenario) => [cenario.nome, cenario] as const))(
    '%s',
    async (nome, cenario) => {
      vi.useFakeTimers({ toFake: ['Date'], now: new Date(AGORA_DO_CONTRATO) });
      const demo = new Demonstracao({
        gerarId: criarContador('d0000000'),
        gerarIdRegistro: criarContador('e0000000'),
      });
      const servidor = setupServer(...criarHandlers(demo));
      servidor.listen({ onUnhandledFrame: 'error' });
      try {
        const respostas = await executarCenario(cenario, {
          tokenDe: async (chave) => tokenDe(chave),
          avancarRelogio: (milissegundos) => vi.setSystemTime(Date.now() + milissegundos),
          pedir: async ({ metodo, caminho, token, corpo }) => {
            const headers: Record<string, string> = {};
            if (token) {
              headers['authorization'] = `Bearer ${token}`;
            }
            if (corpo !== undefined) {
              headers['content-type'] = 'application/json';
            }
            const resposta = await fetch(`${BASE}${caminho}`, {
              method: metodo,
              headers,
              body: corpo === undefined ? undefined : JSON.stringify(corpo),
            });
            return {
              status: resposta.status,
              tipo: resposta.headers.get('content-type') ?? '',
              texto: await resposta.text(),
            };
          },
        });
        expect(respostas).toEqual(RESPOSTAS_CONTRATO[nome]);
      } finally {
        servidor.close();
      }
    },
  );
});
