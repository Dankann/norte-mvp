import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { avaliarAcessoAdmin, avaliarAcessoFinanceiro, recusar, type Recusa } from '@norte/domain';
import { CHAVE_ACESSO, type Acesso } from './acesso.js';
import { DominioException, lancarSeRecusado } from './dominio.exception.js';
import type { RequisicaoAutenticada, UsuarioContexto } from './usuario-contexto.js';

export function avaliarAcesso(acesso: Acesso, usuario: UsuarioContexto): Recusa | null {
  if (acesso === 'ADMIN') {
    return avaliarAcessoAdmin(usuario.papelSistema);
  }
  const recusaFinanceira = avaliarAcessoFinanceiro(usuario.papelSistema);
  if (recusaFinanceira || acesso === 'FINANCEIRO') {
    return recusaFinanceira;
  }
  return usuario.papelEspaco === 'TITULAR' ? null : recusar('SEM_PERMISSAO');
}

/**
 * Confere o papel exigido por `@RotaFinanceira()`, `@RotaAdmin()` ou `@SoTitular()`. Roda depois
 * do `JwtGuard`, que é global, e usa o papel que ele leu do banco.
 */
@Injectable()
export class PapelGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const acesso = this.reflector.getAllAndOverride<Acesso | undefined>(CHAVE_ACESSO, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (!acesso) {
      return true;
    }
    const { usuario } = contexto.switchToHttp().getRequest<RequisicaoAutenticada>();
    if (!usuario) {
      throw new DominioException('NAO_AUTENTICADO');
    }
    lancarSeRecusado(avaliarAcesso(acesso, usuario));
    return true;
  }
}
