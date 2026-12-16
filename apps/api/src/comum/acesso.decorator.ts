import {
  SetMetadata,
  UseGuards,
  applyDecorators,
  createParamDecorator,
  type ExecutionContext,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { CHAVE_ACESSO, CHAVE_ROTA_PUBLICA, type Acesso } from './acesso.js';
import { DominioException } from './dominio.exception.js';
import { PapelGuard } from './papel.guard.js';
import type { MembroContexto, RequisicaoAutenticada, UsuarioContexto } from './usuario-contexto.js';

/** Dispensa o `JwtGuard`: cadastro, login e aceite de convite de quem não tem conta. */
export const Publica = () => SetMetadata(CHAVE_ROTA_PUBLICA, true);

function exigirAcesso(acesso: Acesso) {
  return applyDecorators(SetMetadata(CHAVE_ACESSO, acesso), UseGuards(PapelGuard), ApiBearerAuth());
}

/** Rota de dado financeiro. O administrador recebe 403. Vale na classe ou no método. */
export const RotaFinanceira = () => exigirAcesso('FINANCEIRO');

/** Rota `/admin`. O usuário comum recebe 403. */
export const RotaAdmin = () => exigirAcesso('ADMIN');

/** Rota financeira só do titular do espaço. No método, prevalece sobre o decorator da classe. */
export const SoTitular = () => exigirAcesso('TITULAR');

function lerUsuario(contexto: ExecutionContext): UsuarioContexto {
  const { usuario } = contexto.switchToHttp().getRequest<RequisicaoAutenticada>();
  if (!usuario) {
    throw new DominioException('NAO_AUTENTICADO');
  }
  return usuario;
}

/** O usuário autenticado, com o papel no espaço lido do banco. */
export const UsuarioAtual = createParamDecorator(
  (_dado: unknown, contexto: ExecutionContext): UsuarioContexto => lerUsuario(contexto),
);

/** O membro e o espaço dele, em rotas com `@RotaFinanceira()` ou `@SoTitular()`. */
export const MembroAtual = createParamDecorator(
  (_dado: unknown, contexto: ExecutionContext): MembroContexto => {
    const { usuarioId, espacoId, papelEspaco } = lerUsuario(contexto);
    if (espacoId === null || papelEspaco === null) {
      throw new DominioException('SEM_PERMISSAO');
    }
    return { usuarioId, espacoId, papelEspaco };
  },
);
