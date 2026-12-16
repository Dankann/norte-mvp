// Apoio dos testes dos handlers: os mesmos handlers do navegador, no `setupServer` do Node.
import { USUARIOS, type ChaveUsuario } from '@norte/fixtures';
import { setupServer } from 'msw/node';
import { Demonstracao } from '../demonstracao';
import { criarHandlers } from '../handlers';

export const BASE = 'http://norte.test/api/v1';

/** Ids determinísticos, no formato uuid, para os dois lados da comparação gerarem a mesma carga. */
export function criarContador(prefixo: string): () => string {
  let proximo = 1;
  return () => `${prefixo}-0000-4000-8000-${(proximo++).toString(16).padStart(12, '0')}`;
}

export interface Resposta<T = unknown> {
  status: number;
  corpo: T;
  texto: string;
  tipo: string;
}

export interface Pedido {
  metodo?: string;
  /** Persona da carga (o token é `demo.<id>`) ou um token pronto. */
  como?: ChaveUsuario | { token: string };
  corpo?: unknown;
}

export function tokenDe(chave: ChaveUsuario): string {
  const usuario = USUARIOS.find((item) => item.chave === chave);
  if (!usuario) {
    throw new Error(`Usuário fora da carga: ${chave}`);
  }
  return `demo.${usuario.id}`;
}

export function criarServidorDeDemonstracao() {
  const demo = new Demonstracao({
    gerarId: criarContador('20000000'),
    gerarIdRegistro: criarContador('60000000'),
  });
  const servidor = setupServer(...criarHandlers(demo));

  async function pedir<T = unknown>(
    caminho: string,
    { metodo = 'GET', como, corpo }: Pedido = {},
  ): Promise<Resposta<T>> {
    const headers: Record<string, string> = {};
    if (como) {
      headers['authorization'] = `Bearer ${typeof como === 'string' ? tokenDe(como) : como.token}`;
    }
    if (corpo !== undefined) {
      headers['content-type'] = 'application/json';
    }
    const resposta = await fetch(`${BASE}${caminho}`, {
      method: metodo,
      headers,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    const texto = await resposta.text();
    const tipo = resposta.headers.get('content-type') ?? '';
    const corpoLido = tipo.includes('json') && texto ? (JSON.parse(texto) as T) : (texto as T);
    return { status: resposta.status, corpo: corpoLido, texto, tipo };
  }

  return { demo, servidor, pedir };
}
