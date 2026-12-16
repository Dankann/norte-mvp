import type { DetalheErro } from './contratos/erros.js';
import type { AlterarUsuarioAdminRequisicao } from './contratos/admin.js';
import type { PapelSistema, Plano } from './contratos/enums.js';
import type { ConexaoEntrada } from './entradas.js';
import { MENSAGEM_LIMITE_CONEXOES, recusar, type Recusa } from './erros.js';

export const LIMITE_CONEXOES_ATIVAS_FREE = 2;
export const MAXIMO_MEMBROS_ESPACO = 2;

/** Nulo quando o plano não tem limite. */
export function obterLimiteConexoesAtivas(plano: Plano): number | null {
  return plano === 'FREE' ? LIMITE_CONEXOES_ATIVAS_FREE : null;
}

/** Só `ATIVA` conta para o limite; `EXPIRADA` e `REVOGADA` não. */
export function contarConexoesAtivas(conexoes: readonly Pick<ConexaoEntrada, 'status'>[]): number {
  return conexoes.filter((conexao) => conexao.status === 'ATIVA').length;
}

/** R2: o plano aceita mais uma conexão `ATIVA`? Vale para conectar e para renovar uma `EXPIRADA`. */
export function permitirNovaConexaoAtiva(plano: Plano, quantidadeAtivas: number): boolean {
  const limite = obterLimiteConexoesAtivas(plano);
  return limite === null || quantidadeAtivas < limite;
}

/** R3: só o Norte+ convida. */
export function permitirConvite(plano: Plano): boolean {
  return plano === 'NORTE_PLUS';
}

export function recusarLimiteConexoes(): Recusa {
  return recusar('LIMITE_PLANO', MENSAGEM_LIMITE_CONEXOES);
}

/**
 * `PATCH /admin/usuarios/{id}`: pede ao menos `status` ou `plano`, e `plano` não se aplica a um
 * administrador, que não tem espaço.
 */
export function avaliarAlteracaoUsuarioAdmin(
  papelSistemaAlvo: PapelSistema,
  requisicao: AlterarUsuarioAdminRequisicao,
): Recusa | null {
  if (requisicao.status === undefined && requisicao.plano === undefined) {
    return recusar('ENTRADA_INVALIDA', 'Informe status ou plano.');
  }
  if (requisicao.plano !== undefined && papelSistemaAlvo === 'ADMIN') {
    return recusar('CONFLITO', 'O administrador não tem espaço, então não tem plano.');
  }
  return null;
}

/** `PATCH /admin/usuarios/{id}` sem `status` nem `plano`: os dois campos recebem o detalhe. */
export function validarAlteracaoUsuarioAdmin(
  requisicao: AlterarUsuarioAdminRequisicao,
): DetalheErro[] {
  if (requisicao.status !== undefined || requisicao.plano !== undefined) {
    return [];
  }
  const mensagem = 'Informe status ou plano.';
  return [
    { campo: 'status', mensagem },
    { campo: 'plano', mensagem },
  ];
}
