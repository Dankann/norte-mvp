import { ValidationPipe, type ValidationError } from '@nestjs/common';
import type { DetalheErro } from '@norte/domain';
import { DominioException } from './dominio.exception.js';

const MENSAGEM_CAMPO_DESCONHECIDO = 'Campo não permitido.';

/**
 * Um detalhe por mensagem distinta de cada campo, com o caminho em notação de ponto. Duas regras
 * com a mesma mensagem (como `IsString` e `IsNotEmpty` com "Informe a senha.") viram um detalhe só.
 */
export function montarDetalhesValidacao(erros: ValidationError[], prefixo = ''): DetalheErro[] {
  return erros.flatMap((erro) => {
    const campo = prefixo ? `${prefixo}.${erro.property}` : erro.property;
    const mensagens = Object.entries(erro.constraints ?? {}).map(([regra, mensagem]) =>
      regra === 'whitelistValidation' ? MENSAGEM_CAMPO_DESCONHECIDO : mensagem,
    );
    const proprios = [...new Set(mensagens)].map((mensagem) => ({ campo, mensagem }));
    return [...proprios, ...montarDetalhesValidacao(erro.children ?? [], campo)];
  });
}

export function criarValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (erros) =>
      new DominioException('ENTRADA_INVALIDA', undefined, montarDetalhesValidacao(erros)),
  });
}
