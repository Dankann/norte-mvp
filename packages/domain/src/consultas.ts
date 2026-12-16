import type { ConsultaPaginada, Paginado } from './contratos/comum.js';
import type { DetalheErro } from './contratos/erros.js';
import type { ConsultaEnvelopes } from './contratos/envelopes.js';
import type { ConsultaTransacoes } from './contratos/transacoes.js';
import { validarData, validarMes, type Data } from './datas.js';

export const PAGINA_INICIAL = 1;
export const TAMANHO_PAGINA_PADRAO = 20;
export const TAMANHO_PAGINA_MAXIMO = 100;

export interface Paginacao {
  pagina: number;
  tamanho: number;
}

/** `pagina` começa em 1; `tamanho` tem padrão 20 e máximo 100. */
export function validarPaginacao(consulta: ConsultaPaginada): DetalheErro[] {
  const detalhes: DetalheErro[] = [];
  if (
    consulta.pagina !== undefined &&
    (!Number.isInteger(consulta.pagina) || consulta.pagina < PAGINA_INICIAL)
  ) {
    detalhes.push({
      campo: 'pagina',
      mensagem: 'pagina deve ser um número inteiro maior que zero.',
    });
  }
  if (
    consulta.tamanho !== undefined &&
    (!Number.isInteger(consulta.tamanho) ||
      consulta.tamanho < 1 ||
      consulta.tamanho > TAMANHO_PAGINA_MAXIMO)
  ) {
    detalhes.push({
      campo: 'tamanho',
      mensagem: `tamanho deve ser um número inteiro de 1 a ${TAMANHO_PAGINA_MAXIMO}.`,
    });
  }
  return detalhes;
}

export function normalizarPaginacao(consulta: ConsultaPaginada): Paginacao {
  return {
    pagina: consulta.pagina ?? PAGINA_INICIAL,
    tamanho: consulta.tamanho ?? TAMANHO_PAGINA_PADRAO,
  };
}

/** Quantos itens pular, para o `skip` do repository. */
export function calcularDeslocamento({ pagina, tamanho }: Paginacao): number {
  return (pagina - 1) * tamanho;
}

/** Recorta uma lista já filtrada e ordenada. Usado onde a lista está em memória. */
export function paginar<T>(itens: readonly T[], paginacao: Paginacao): Paginado<T> {
  const inicio = calcularDeslocamento(paginacao);
  return {
    itens: itens.slice(inicio, inicio + paginacao.tamanho),
    pagina: paginacao.pagina,
    tamanho: paginacao.tamanho,
    total: itens.length,
  };
}

export function validarConsultaTransacoes(consulta: ConsultaTransacoes): DetalheErro[] {
  const detalhes = validarPaginacao(consulta);
  for (const campo of ['de', 'ate'] as const) {
    const valor = consulta[campo];
    if (valor !== undefined && !validarData(valor)) {
      detalhes.push({ campo, mensagem: `${campo} deve estar no formato AAAA-MM-DD.` });
    }
  }
  return detalhes;
}

/** `GET /envelopes`: `mes` é opcional e, quando vem, segue `AAAA-MM`. */
export function validarConsultaEnvelopes(consulta: ConsultaEnvelopes): DetalheErro[] {
  if (consulta.mes !== undefined && !validarMes(consulta.mes)) {
    return [{ campo: 'mes', mensagem: 'mes deve estar no formato AAAA-MM.' }];
  }
  return [];
}

/**
 * Filtros de `GET /transacoes`: `conta` e `categoria` por id, `de` e `ate` inclusivos, e `q`
 * contido na descrição sem diferenciar maiúsculas de minúsculas.
 */
export function filtrarTransacoes<
  T extends { contaId: string; categoriaId: string | null; data: Data; descricao: string },
>(itens: readonly T[], consulta: ConsultaTransacoes): T[] {
  const busca = consulta.q?.trim().toLowerCase();
  return itens.filter(
    (item) =>
      (consulta.conta === undefined || item.contaId === consulta.conta) &&
      (consulta.categoria === undefined || item.categoriaId === consulta.categoria) &&
      (consulta.de === undefined || item.data >= consulta.de) &&
      (consulta.ate === undefined || item.data <= consulta.ate) &&
      (!busca || item.descricao.toLowerCase().includes(busca)),
  );
}
