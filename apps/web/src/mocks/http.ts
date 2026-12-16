import {
  STATUS_POR_CODIGO_ERRO,
  avaliarAcessoAdmin,
  avaliarAcessoFinanceiro,
  avaliarSessao,
  montarErroResposta,
  type CodigoErro,
  type DetalheErro,
  type PapelEspaco,
  type PapelSistema,
  type Recusa,
} from '@norte/domain';
import {
  HttpResponse,
  type DefaultBodyType,
  type HttpResponseResolver,
  type PathParams,
} from 'msw';
import { obterMembro, obterUsuario, type EstadoMemoria } from './estado';

/** Os handlers casam o caminho com qualquer origem, como a API em `VITE_API_URL` ou relativa. */
export function rotaApi(caminho: string): string {
  return `*/api/v1${caminho}`;
}

/** Recusa de regra, lançada pelos handlers e convertida no corpo `{ codigo, mensagem, detalhes }`. */
export class ErroDemonstracao extends Error {
  readonly codigo: CodigoErro;
  readonly detalhes: DetalheErro[];

  constructor(codigo: CodigoErro, mensagem?: string, detalhes: DetalheErro[] = []) {
    super(mensagem);
    this.codigo = codigo;
    this.detalhes = detalhes;
  }
}

export function falhar(codigo: CodigoErro, mensagem?: string): never {
  throw new ErroDemonstracao(codigo, mensagem);
}

export function falharSeRecusado(recusa: Recusa | null): void {
  if (recusa) {
    throw new ErroDemonstracao(recusa.codigo, recusa.mensagem);
  }
}

export function falharSeInvalido(detalhes: DetalheErro[]): void {
  if (detalhes.length > 0) {
    throw new ErroDemonstracao('ENTRADA_INVALIDA', undefined, detalhes);
  }
}

export function responderErro(codigo: CodigoErro, mensagem?: string, detalhes: DetalheErro[] = []) {
  return HttpResponse.json(montarErroResposta(codigo, mensagem || undefined, detalhes), {
    status: STATUS_POR_CODIGO_ERRO[codigo],
  });
}

export function semConteudo() {
  return new HttpResponse(null, { status: 204 });
}

/** Envolve um handler: a recusa lançada vira a resposta de erro, como o filtro global da API. */
export function tratar<Params extends PathParams>(
  resolver: HttpResponseResolver<Params, DefaultBodyType>,
): HttpResponseResolver<Params, DefaultBodyType> {
  return async (info) => {
    try {
      return await resolver(info);
    } catch (erro) {
      if (erro instanceof ErroDemonstracao) {
        return responderErro(erro.codigo, erro.message, erro.detalhes);
      }
      throw erro;
    }
  };
}

/** Corpo JSON da requisição; vazio ou malformado vira objeto vazio. */
export async function lerCorpo(request: Request): Promise<Record<string, unknown>> {
  const texto = await request.text();
  if (!texto) {
    return {};
  }
  try {
    const corpo: unknown = JSON.parse(texto);
    return typeof corpo === 'object' && corpo !== null ? (corpo as Record<string, unknown>) : {};
  } catch {
    return falhar('ENTRADA_INVALIDA');
  }
}

/** Parâmetro numérico da consulta, como o `@Type(() => Number)` da API: ausente fica indefinido. */
export function lerNumero(url: URL, nome: string): number | undefined {
  const valor = url.searchParams.get(nome);
  return valor === null ? undefined : Number(valor);
}

export function lerTexto(url: URL, nome: string): string | undefined {
  return url.searchParams.get(nome) ?? undefined;
}

export function textoOuVazio(valor: unknown): string {
  return typeof valor === 'string' ? valor : '';
}

const PREFIXO_TOKEN = 'demo.';
const PREFIXO_BEARER = /^Bearer\s+(\S+)$/i;

/** O token do modo demonstração é o texto fixo `demo.<usuarioId>`, sem assinatura (ADR-05). */
export function emitirToken(usuarioId: string): { token: string } {
  return { token: `${PREFIXO_TOKEN}${usuarioId}` };
}

export interface Sessao {
  usuarioId: string;
  papelSistema: PapelSistema;
  espacoId: string | null;
  papelEspaco: PapelEspaco | null;
}

export interface SessaoDeMembro extends Sessao {
  espacoId: string;
  papelEspaco: PapelEspaco;
}

export function temAutorizacao(request: Request): boolean {
  return request.headers.has('authorization');
}

/**
 * As mesmas conferências do guard da API: token no formato, usuário existente e `ATIVO`, membro
 * de um espaço (menos o administrador). Como o token não traz o espaço, vale o espaço atual do
 * usuário, e o papel também é sempre o que está gravado.
 */
export function autenticar(request: Request, estado: EstadoMemoria): Sessao {
  const token = PREFIXO_BEARER.exec(request.headers.get('authorization') ?? '')?.[1];
  const usuarioId = token?.startsWith(PREFIXO_TOKEN) ? token.slice(PREFIXO_TOKEN.length) : null;
  const usuario = usuarioId ? obterUsuario(estado, usuarioId) : undefined;
  if (!usuario) {
    return falhar('NAO_AUTENTICADO');
  }
  const membro = usuario.papelSistema === 'ADMIN' ? undefined : obterMembro(estado, usuario.id);
  falharSeRecusado(
    avaliarSessao({
      payload: {
        sub: usuario.id,
        espacoId: membro?.espacoId ?? null,
        papelEspaco: membro?.papel ?? null,
        papelSistema: usuario.papelSistema,
      },
      status: usuario.status,
      membroDoEspacoDoToken: membro !== undefined,
    }),
  );
  return {
    usuarioId: usuario.id,
    papelSistema: usuario.papelSistema,
    espacoId: membro?.espacoId ?? null,
    papelEspaco: membro?.papel ?? null,
  };
}

/** Rota financeira: o administrador recebe 403. */
export function autenticarMembro(request: Request, estado: EstadoMemoria): SessaoDeMembro {
  const sessao = autenticar(request, estado);
  falharSeRecusado(avaliarAcessoFinanceiro(sessao.papelSistema));
  if (sessao.espacoId === null || sessao.papelEspaco === null) {
    return falhar('NAO_AUTENTICADO');
  }
  return { ...sessao, espacoId: sessao.espacoId, papelEspaco: sessao.papelEspaco };
}

/** Rota `/admin`: o usuário comum recebe 403. */
export function autenticarAdmin(request: Request, estado: EstadoMemoria): Sessao {
  const sessao = autenticar(request, estado);
  falharSeRecusado(avaliarAcessoAdmin(sessao.papelSistema));
  return sessao;
}
