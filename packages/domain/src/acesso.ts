import type { TokenPayload } from './contratos/comum.js';
import type { PapelSistema, StatusUsuario } from './contratos/enums.js';
import { recusar, type Recusa } from './erros.js';

export const VALIDADE_TOKEN_HORAS = 8;
export const TAMANHO_MINIMO_SENHA = 8;

export function validarSenha(senha: string): boolean {
  return senha.length >= TAMANHO_MINIMO_SENHA;
}

/** Login de usuário `BLOQUEADO` é recusado com 401, como credencial errada. */
export function avaliarLogin(status: StatusUsuario): Recusa | null {
  return status === 'ATIVO' ? null : recusar('NAO_AUTENTICADO', 'E-mail ou senha inválidos.');
}

/**
 * Conferência do guard a cada requisição. `membroDoEspacoDoToken` vem do banco; para o
 * administrador só o status conta.
 */
export function avaliarSessao(entrada: {
  payload: TokenPayload;
  status: StatusUsuario;
  membroDoEspacoDoToken: boolean;
}): Recusa | null {
  if (entrada.status !== 'ATIVO') {
    return recusar('NAO_AUTENTICADO');
  }
  if (entrada.payload.papelSistema === 'ADMIN') {
    return null;
  }
  if (entrada.payload.espacoId === null || !entrada.membroDoEspacoDoToken) {
    return recusar('NAO_AUTENTICADO');
  }
  return null;
}

/** Rotas financeiras e `DELETE /me`: o administrador recebe 403. */
export function avaliarAcessoFinanceiro(papelSistema: PapelSistema): Recusa | null {
  return papelSistema === 'ADMIN' ? recusar('SEM_PERMISSAO') : null;
}

/** Rotas `/admin`: o usuário comum recebe 403. */
export function avaliarAcessoAdmin(papelSistema: PapelSistema): Recusa | null {
  return papelSistema === 'ADMIN' ? null : recusar('SEM_PERMISSAO');
}
