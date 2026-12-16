// Contrato entre a API e os handlers do modo demonstração (etapa 8). A API real, com o banco em
// memória, executa os cenários de `@norte/fixtures/contrato` e confere as respostas com
// `respostas.json`; os handlers do MSW conferem o mesmo arquivo no teste do web. Com
// `ATUALIZAR_CONTRATO=1`, este teste grava o arquivo a partir da API, que é a referência.
import { jest } from '@jest/globals';
import * as cripto from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { RespostaNormalizada } from '@norte/fixtures/contrato';

/** Ids no formato uuid, iguais aos dos handlers: a carga e as conexões novas saem iguais. */
function criarContador(prefixo: string): () => string {
  let proximo = 1;
  return () => `${prefixo}-0000-4000-8000-${(proximo++).toString(16).padStart(12, '0')}`;
}

let gerarIdAtual = criarContador('d0000000');
// O `ConexaoService` usa `randomUUID` para a conexão nova e as linhas da carga; aqui ele segue o
// mesmo contador dos handlers, para a ordem das transações empatadas na data sair igual.
jest.unstable_mockModule('node:crypto', () => {
  const randomUUID = () => gerarIdAtual() as `${string}-${string}-${string}-${string}-${string}`;
  return { ...cripto, randomUUID, default: { ...cripto, randomUUID } };
});

const { criarAplicacaoEmMemoria } = await import('./aplicacao-memoria.js');
const { USUARIOS } = await import('@norte/fixtures');
const { AGORA_DO_CONTRATO, CENARIOS_CONTRATO, RESPOSTAS_CONTRATO, executarCenario } =
  await import('@norte/fixtures/contrato');

const SO_DATE = [
  'hrtime',
  'nextTick',
  'performance',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
] as const;

const ATUALIZAR = process.env['ATUALIZAR_CONTRATO'] === '1';
const ARQUIVO_RESPOSTAS = fileURLToPath(
  new URL('../../../../packages/fixtures/src/contrato/respostas.json', import.meta.url),
);
const gravadas: Record<string, RespostaNormalizada[]> = {};

describe('contrato da API com os cenários compartilhados com o modo demonstração', () => {
  afterAll(() => {
    if (ATUALIZAR) {
      writeFileSync(ARQUIVO_RESPOSTAS, `${JSON.stringify(gravadas, null, 2)}\n`);
    }
  });

  it.each(CENARIOS_CONTRATO.map((cenario) => [cenario.nome, cenario] as const))(
    '%s',
    async (nome, cenario) => {
      const agora = new Date(AGORA_DO_CONTRATO);
      jest.useFakeTimers({ now: agora, doNotFake: [...SO_DATE] });
      gerarIdAtual = criarContador('d0000000');
      const aplicacao = await criarAplicacaoEmMemoria({
        agora,
        gerarId: () => gerarIdAtual(),
        gerarIdRegistro: criarContador('e0000000'),
      });
      try {
        const pedir = async ({
          metodo,
          caminho,
          token,
          corpo,
        }: {
          metodo: string;
          caminho: string;
          token: string | null;
          corpo?: unknown;
        }) => {
          const headers: Record<string, string> = {};
          if (token) {
            headers['authorization'] = `Bearer ${token}`;
          }
          if (corpo !== undefined) {
            headers['content-type'] = 'application/json';
          }
          const resposta = await fetch(`${aplicacao.base}${caminho}`, {
            method: metodo,
            headers,
            body: corpo === undefined ? undefined : JSON.stringify(corpo),
          });
          return {
            status: resposta.status,
            tipo: resposta.headers.get('content-type') ?? '',
            texto: await resposta.text(),
          };
        };
        const respostas = await executarCenario(cenario, {
          pedir,
          tokenDe: async (chave) => {
            const usuario = USUARIOS.find((item) => item.chave === chave);
            const login = await pedir({
              metodo: 'POST',
              caminho: '/auth/login',
              token: null,
              corpo: { email: usuario?.email, senha: usuario?.senhaDemonstracao },
            });
            return (JSON.parse(login.texto) as { token: string }).token;
          },
          avancarRelogio: (milissegundos) => jest.setSystemTime(Date.now() + milissegundos),
        });
        if (ATUALIZAR) {
          gravadas[nome] = respostas;
        } else {
          expect(respostas).toEqual(RESPOSTAS_CONTRATO[nome]);
        }
      } finally {
        await aplicacao.fechar();
        jest.useRealTimers();
      }
    },
  );
});
