export const CODIGOS_ERRO = [
  'ENTRADA_INVALIDA',
  'NAO_AUTENTICADO',
  'SEM_PERMISSAO',
  'LIMITE_PLANO',
  'NAO_ENCONTRADO',
  'CONFLITO',
  'ERRO_INTERNO',
] as const;
export type CodigoErro = (typeof CODIGOS_ERRO)[number];

export const STATUS_POR_CODIGO_ERRO: Readonly<Record<CodigoErro, number>> = {
  ENTRADA_INVALIDA: 400,
  NAO_AUTENTICADO: 401,
  SEM_PERMISSAO: 403,
  LIMITE_PLANO: 403,
  NAO_ENCONTRADO: 404,
  CONFLITO: 409,
  ERRO_INTERNO: 500,
};

export interface DetalheErro {
  campo: string;
  mensagem: string;
}

export interface ErroResposta {
  codigo: CodigoErro;
  mensagem: string;
  detalhes: DetalheErro[];
}
