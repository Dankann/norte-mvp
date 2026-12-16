import type { PapelEspaco, PapelSistema } from './enums.js';

/** Data e hora em ISO 8601 UTC, como `2026-12-15T15:04:05.000Z`. */
export type DataHora = string;

export interface ConsultaPaginada {
  pagina?: number;
  tamanho?: number;
}

export interface Paginado<T> {
  itens: T[];
  pagina: number;
  tamanho: number;
  total: number;
}

/** Payload do JWT. `espacoId` e `papelEspaco` são nulos para o administrador. */
export interface TokenPayload {
  sub: string;
  espacoId: string | null;
  papelEspaco: PapelEspaco | null;
  papelSistema: PapelSistema;
}
