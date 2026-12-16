import type { PapelEspaco, PapelSistema } from '@norte/domain';
import type { Request } from 'express';

/**
 * Quem faz a requisição, como o `JwtGuard` leu do banco. `papelEspaco` é o papel atual no espaço,
 * nunca o do token. Para o administrador, `espacoId` e `papelEspaco` são nulos.
 */
export interface UsuarioContexto {
  usuarioId: string;
  papelSistema: PapelSistema;
  espacoId: string | null;
  papelEspaco: PapelEspaco | null;
}

/** Contexto de uma rota financeira: o usuário é membro de um espaço. */
export interface MembroContexto {
  usuarioId: string;
  espacoId: string;
  papelEspaco: PapelEspaco;
}

export interface RequisicaoAutenticada extends Request {
  usuario?: UsuarioContexto;
}
