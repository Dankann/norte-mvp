import { MENSAGENS_ERRO, type CodigoErro, type DetalheErro, type Recusa } from '@norte/domain';

/**
 * Erro com um código de standards.md. Services e guards lançam esta exceção; o filtro global
 * transforma em `{ codigo, mensagem, detalhes }` com o status do código.
 */
export class DominioException extends Error {
  constructor(
    readonly codigo: CodigoErro,
    mensagem: string = MENSAGENS_ERRO[codigo],
    readonly detalhes: DetalheErro[] = [],
  ) {
    super(mensagem);
    this.name = 'DominioException';
  }

  static de(recusa: Recusa): DominioException {
    return new DominioException(recusa.codigo, recusa.mensagem);
  }
}

/** Lança a recusa devolvida por uma função de decisão do domínio, se houver. */
export function lancarSeRecusado(recusa: Recusa | null): void {
  if (recusa) {
    throw DominioException.de(recusa);
  }
}

/** Lança 400 `ENTRADA_INVALIDA` com os detalhes de uma validação do domínio, se houver. */
export function lancarSeInvalido(detalhes: DetalheErro[]): void {
  if (detalhes.length > 0) {
    throw new DominioException('ENTRADA_INVALIDA', undefined, detalhes);
  }
}
