import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  PAPEIS_ESPACO,
  PAPEIS_SISTEMA,
  avaliarSessao,
  type PapelEspaco,
  type PapelSistema,
  type TokenPayload,
} from '@norte/domain';
import { UsuarioRepository } from '../auth/usuario.repository.js';
import { CHAVE_ROTA_PUBLICA, type RotaPublica } from './acesso.js';
import { DominioException, lancarSeRecusado } from './dominio.exception.js';
import type { RequisicaoAutenticada } from './usuario-contexto.js';

const PREFIXO_BEARER = /^Bearer\s+(\S+)$/i;

function eTextoOuNulo(valor: unknown): valor is string | null {
  return valor === null || typeof valor === 'string';
}

function lerPayload(valor: unknown): TokenPayload | null {
  if (typeof valor !== 'object' || valor === null) {
    return null;
  }
  const { sub, espacoId, papelEspaco, papelSistema } = valor as Record<string, unknown>;
  const papelSistemaValido = PAPEIS_SISTEMA.includes(papelSistema as PapelSistema);
  const papelEspacoValido =
    papelEspaco === null || PAPEIS_ESPACO.includes(papelEspaco as PapelEspaco);
  if (typeof sub !== 'string' || !eTextoOuNulo(espacoId)) {
    return null;
  }
  if (!papelSistemaValido || !papelEspacoValido) {
    return null;
  }
  return {
    sub,
    espacoId,
    papelEspaco: papelEspaco as PapelEspaco | null,
    papelSistema: papelSistema as PapelSistema,
  };
}

/**
 * Guard global. Exige `Authorization: Bearer <token>` em toda rota sem `@Publica()`, confere no
 * banco a cada requisição se o usuário está `ATIVO` e ainda é membro do espaço do token, e entrega
 * ao controller o contexto com o papel atual (ADR-07). Qualquer falha responde 401.
 */
@Injectable()
export class JwtGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly usuarios: UsuarioRepository,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const publica = this.reflector.getAllAndOverride<RotaPublica | undefined>(CHAVE_ROTA_PUBLICA, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (publica === 'SEM_TOKEN') {
      return true;
    }
    const requisicao = contexto.switchToHttp().getRequest<RequisicaoAutenticada>();
    if (publica === 'TOKEN_OPCIONAL' && requisicao.headers.authorization === undefined) {
      return true;
    }
    const payload = await this.verificarToken(requisicao.headers.authorization);
    const sessao = await this.usuarios.buscarSessao(payload.sub);
    if (!sessao) {
      throw new DominioException('NAO_AUTENTICADO');
    }
    lancarSeRecusado(
      avaliarSessao({
        payload: { ...payload, papelSistema: sessao.papelSistema },
        status: sessao.status,
        membroDoEspacoDoToken:
          sessao.membro !== null && sessao.membro.espacoId === payload.espacoId,
      }),
    );
    const membro = sessao.papelSistema === 'ADMIN' ? null : sessao.membro;
    requisicao.usuario = {
      usuarioId: payload.sub,
      papelSistema: sessao.papelSistema,
      espacoId: membro?.espacoId ?? null,
      papelEspaco: membro?.papel ?? null,
    };
    return true;
  }

  private async verificarToken(cabecalho: string | undefined): Promise<TokenPayload> {
    const token = cabecalho ? PREFIXO_BEARER.exec(cabecalho)?.[1] : undefined;
    if (!token) {
      throw new DominioException('NAO_AUTENTICADO');
    }
    let conteudo: unknown;
    try {
      conteudo = await this.jwt.verifyAsync<Record<string, unknown>>(token);
    } catch {
      throw new DominioException('NAO_AUTENTICADO');
    }
    const payload = lerPayload(conteudo);
    if (!payload) {
      throw new DominioException('NAO_AUTENTICADO');
    }
    return payload;
  }
}
