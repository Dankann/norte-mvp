/**
 * Quem pode chamar uma rota, além de estar autenticado.
 * - `FINANCEIRO`: membro de um espaço; o administrador recebe 403.
 * - `ADMIN`: só o administrador; o usuário comum recebe 403.
 * - `TITULAR`: rota financeira que só o titular do espaço chama.
 */
export type Acesso = 'FINANCEIRO' | 'ADMIN' | 'TITULAR';

export const CHAVE_ACESSO = 'norte:acesso';
export const CHAVE_ROTA_PUBLICA = 'norte:rota-publica';
