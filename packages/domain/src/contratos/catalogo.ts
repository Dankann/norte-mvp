import type { TipoInstituicao } from './enums.js';

/** Item de `GET /instituicoes` (só as ativas) e de `GET /admin/instituicoes` (todas). */
export interface InstituicaoResposta {
  id: string;
  nome: string;
  tipo: TipoInstituicao;
  ativa: boolean;
}

/** Item de `GET /categorias` e de `GET /admin/categorias`. */
export interface CategoriaResposta {
  id: string;
  nome: string;
}
