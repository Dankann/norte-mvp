import {
  CODIGOS_ERRO,
  MENSAGENS_ERRO,
  type CodigoErro,
  type DetalheErro,
  type ErroResposta,
} from '@norte/domain';
import { apagarToken, obterToken } from './sessao';

export const URL_API = import.meta.env.VITE_API_URL ?? '/api/v1';

const MENSAGEM_SEM_CONEXAO =
  'Não foi possível falar com o servidor. Confira a conexão e tente de novo.';

/** Erro de uma chamada à API, com o corpo `{ codigo, mensagem, detalhes }` já lido. */
export class ErroApi extends Error {
  readonly status: number;
  readonly codigo: CodigoErro;
  readonly detalhes: DetalheErro[];

  constructor(status: number, corpo: ErroResposta) {
    super(corpo.mensagem);
    this.name = 'ErroApi';
    this.status = status;
    this.codigo = corpo.codigo;
    this.detalhes = corpo.detalhes;
  }
}

export function obterMensagemDeErro(erro: unknown): string {
  if (erro instanceof ErroApi) {
    return erro.message;
  }
  return MENSAGENS_ERRO.ERRO_INTERNO;
}

/** Os `detalhes` de um `ENTRADA_INVALIDA` por campo, para mostrar cada um junto do seu campo. */
export function obterErrosDeCampo(erro: unknown): Partial<Record<string, string>> {
  if (!(erro instanceof ErroApi)) {
    return {};
  }
  return Object.fromEntries(erro.detalhes.map(({ campo, mensagem }) => [campo, mensagem]));
}

type ValorConsulta = string | number | boolean | null | undefined;
export type Consulta = Readonly<Record<string, ValorConsulta>>;

interface OpcoesRequisicao {
  metodo?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  corpo?: unknown;
  consulta?: Consulta;
}

export function montarUrl(caminho: string, consulta?: Consulta): string {
  const parametros = new URLSearchParams();
  for (const [nome, valor] of Object.entries(consulta ?? {})) {
    if (valor !== undefined && valor !== null && valor !== '') {
      parametros.set(nome, String(valor));
    }
  }
  const texto = parametros.toString();
  return `${URL_API}${caminho}${texto ? `?${texto}` : ''}`;
}

function codigoPorStatus(status: number): CodigoErro {
  switch (status) {
    case 400:
      return 'ENTRADA_INVALIDA';
    case 401:
      return 'NAO_AUTENTICADO';
    case 403:
      return 'SEM_PERMISSAO';
    case 404:
      return 'NAO_ENCONTRADO';
    case 409:
      return 'CONFLITO';
    default:
      return 'ERRO_INTERNO';
  }
}

function lerCorpoDeErro(status: number, corpo: unknown): ErroResposta {
  if (typeof corpo === 'object' && corpo !== null) {
    const { codigo, mensagem, detalhes } = corpo as Record<string, unknown>;
    if (
      typeof codigo === 'string' &&
      (CODIGOS_ERRO as readonly string[]).includes(codigo) &&
      typeof mensagem === 'string'
    ) {
      return {
        codigo: codigo as CodigoErro,
        mensagem,
        detalhes: Array.isArray(detalhes) ? (detalhes as DetalheErro[]) : [],
      };
    }
  }
  const codigo = codigoPorStatus(status);
  return { codigo, mensagem: MENSAGENS_ERRO[codigo], detalhes: [] };
}

async function lerJson(resposta: Response): Promise<unknown> {
  const texto = await resposta.text();
  if (!texto) {
    return undefined;
  }
  try {
    return JSON.parse(texto);
  } catch {
    return undefined;
  }
}

async function enviar(caminho: string, opcoes: OpcoesRequisicao): Promise<Response> {
  const cabecalhos: Record<string, string> = { Accept: 'application/json' };
  const token = obterToken();
  if (token) {
    cabecalhos.Authorization = `Bearer ${token}`;
  }
  if (opcoes.corpo !== undefined) {
    cabecalhos['Content-Type'] = 'application/json';
  }

  let resposta: Response;
  try {
    resposta = await fetch(montarUrl(caminho, opcoes.consulta), {
      method: opcoes.metodo ?? 'GET',
      headers: cabecalhos,
      body: opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
    });
  } catch {
    throw new ErroApi(0, { codigo: 'ERRO_INTERNO', mensagem: MENSAGEM_SEM_CONEXAO, detalhes: [] });
  }

  if (!resposta.ok) {
    if (resposta.status === 401) {
      apagarToken();
    }
    throw new ErroApi(resposta.status, lerCorpoDeErro(resposta.status, await lerJson(resposta)));
  }
  return resposta;
}

/** Chamada JSON à API. Respostas 204 devolvem `undefined`. */
export async function requisitar<T>(caminho: string, opcoes: OpcoesRequisicao = {}): Promise<T> {
  const resposta = await enviar(caminho, opcoes);
  if (resposta.status === 204) {
    return undefined as T;
  }
  return (await lerJson(resposta)) as T;
}

/** Baixa a resposta como arquivo, com o mesmo token e o mesmo tratamento de erro das outras chamadas. */
export async function baixarArquivo(
  caminho: string,
  nomeArquivo: string,
  consulta?: Consulta,
): Promise<void> {
  const resposta = await enviar(caminho, { consulta });
  const endereco = URL.createObjectURL(await resposta.blob());
  const link = document.createElement('a');
  link.href = endereco;
  link.download = nomeArquivo;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(endereco);
}
