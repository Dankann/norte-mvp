// Ordens das listas de standards.md. Todas devolvem um array novo.
import type { Data } from './datas.js';

const colacao = new Intl.Collator('pt-BR');

export function compararTextos(a: string, b: string): number {
  return colacao.compare(a, b);
}

/** `data` decrescente e depois `id`. */
export function ordenarTransacoes<T extends { data: Data; id: string }>(itens: readonly T[]): T[] {
  return [...itens].sort((a, b) => b.data.localeCompare(a.data) || a.id.localeCompare(b.id));
}

/** Alertas e auditoria: `criadoEm`, mais recente primeiro. */
export function ordenarPorCriadoEmDesc<T extends { criadoEm: string }>(itens: readonly T[]): T[] {
  return [...itens].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
}

/** Conexões: `consentidoEm`, mais recente primeiro. */
export function ordenarConexoes<T extends { consentidoEm: string }>(itens: readonly T[]): T[] {
  return [...itens].sort((a, b) => b.consentidoEm.localeCompare(a.consentidoEm));
}

export function ordenarContas<T extends { apelido: string }>(itens: readonly T[]): T[] {
  return [...itens].sort((a, b) => compararTextos(a.apelido, b.apelido));
}

/** Envelopes: nome da categoria. */
export function ordenarEnvelopes<T extends { categoria: string }>(itens: readonly T[]): T[] {
  return [...itens].sort((a, b) => compararTextos(a.categoria, b.categoria));
}

export function ordenarRegras<T extends { ordem: number }>(itens: readonly T[]): T[] {
  return [...itens].sort((a, b) => a.ordem - b.ordem);
}

/** Instituições, categorias e usuários. */
export function ordenarPorNome<T extends { nome: string }>(itens: readonly T[]): T[] {
  return [...itens].sort((a, b) => compararTextos(a.nome, b.nome));
}
