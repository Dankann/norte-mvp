import {
  Catch,
  HttpException,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import {
  STATUS_POR_CODIGO_ERRO,
  montarErroResposta,
  type CodigoErro,
  type ErroResposta,
} from '@norte/domain';
import type { Response } from 'express';
import { DominioException } from './dominio.exception.js';

export interface ErroTraduzido {
  status: number;
  corpo: ErroResposta;
}

const CODIGO_POR_STATUS: Readonly<Record<number, CodigoErro>> = {
  400: 'ENTRADA_INVALIDA',
  401: 'NAO_AUTENTICADO',
  403: 'SEM_PERMISSAO',
  404: 'NAO_ENCONTRADO',
  409: 'CONFLITO',
};

function traduzirCodigo(codigo: CodigoErro): ErroTraduzido {
  return { status: STATUS_POR_CODIGO_ERRO[codigo], corpo: montarErroResposta(codigo) };
}

function lerStatusHttp(excecao: unknown): number | null {
  if (excecao instanceof HttpException) {
    return excecao.getStatus();
  }
  // Erros do leitor de corpo do Express (JSON malformado, corpo grande demais) trazem `status`.
  if (typeof excecao === 'object' && excecao !== null && 'status' in excecao) {
    const { status } = excecao;
    return typeof status === 'number' ? status : null;
  }
  return null;
}

/**
 * Converte qualquer exceção no corpo de erro de standards.md. Exceções do Nest e do Express
 * (rota inexistente, JSON malformado) usam a mensagem padrão do código, sem o texto original.
 */
export function traduzirExcecao(excecao: unknown): ErroTraduzido {
  if (excecao instanceof DominioException) {
    return {
      status: STATUS_POR_CODIGO_ERRO[excecao.codigo],
      corpo: montarErroResposta(excecao.codigo, excecao.message, excecao.detalhes),
    };
  }
  const status = lerStatusHttp(excecao);
  if (status === null || status >= 500) {
    return traduzirCodigo('ERRO_INTERNO');
  }
  return traduzirCodigo(CODIGO_POR_STATUS[status] ?? 'ENTRADA_INVALIDA');
}

@Catch()
export class ExcecaoFilter implements ExceptionFilter {
  private readonly logger = new Logger(ExcecaoFilter.name);

  catch(excecao: unknown, host: ArgumentsHost): void {
    const { status, corpo } = traduzirExcecao(excecao);
    if (status >= 500) {
      this.logger.error(excecao instanceof Error ? (excecao.stack ?? excecao.message) : excecao);
    }
    host.switchToHttp().getResponse<Response>().status(status).json(corpo);
  }
}
