import type { CodigoErro, DetalheErro, ErroResposta } from './contratos/erros.js';

/** Recusa de uma regra de negócio. A API lança a exceção do código; o MSW responde o corpo. */
export interface Recusa {
  codigo: CodigoErro;
  mensagem: string;
}

export const MENSAGENS_ERRO: Readonly<Record<CodigoErro, string>> = {
  ENTRADA_INVALIDA: 'Os dados enviados são inválidos.',
  NAO_AUTENTICADO: 'Sessão inválida ou expirada. Entre novamente.',
  SEM_PERMISSAO: 'Você não tem permissão para esta ação.',
  LIMITE_PLANO: 'Esta ação não está disponível no plano Free. Conheça o Norte+.',
  NAO_ENCONTRADO: 'Recurso não encontrado.',
  CONFLITO: 'O estado atual não permite esta ação.',
  ERRO_INTERNO: 'Erro interno. Tente novamente mais tarde.',
};

export const MENSAGEM_LIMITE_CONEXOES =
  'O plano Free permite até 2 conexões ativas. Assine o Norte+ para conectar mais instituições.';

export const MENSAGEM_LIMITE_CONVITE =
  'Convidar um segundo titular é um recurso do Norte+. Assine o Norte+ para compartilhar o espaço.';

export function recusar(codigo: CodigoErro, mensagem: string = MENSAGENS_ERRO[codigo]): Recusa {
  return { codigo, mensagem };
}

/** Corpo `{ codigo, mensagem, detalhes }`. `detalhes` só é preenchido em `ENTRADA_INVALIDA`. */
export function montarErroResposta(
  codigo: CodigoErro,
  mensagem: string = MENSAGENS_ERRO[codigo],
  detalhes: DetalheErro[] = [],
): ErroResposta {
  return { codigo, mensagem, detalhes: codigo === 'ENTRADA_INVALIDA' ? detalhes : [] };
}
