import type { ConsultaPaginada, DataHora } from './comum.js';
import type { PapelEspaco, PapelSistema, Plano, StatusUsuario, TipoInstituicao } from './enums.js';

/** `POST /admin/instituicoes` */
export interface CriarInstituicaoRequisicao {
  nome: string;
  tipo: TipoInstituicao;
  ativa?: boolean;
}

/** `PATCH /admin/instituicoes/{id}` */
export type AlterarInstituicaoRequisicao = Partial<CriarInstituicaoRequisicao>;

/** `POST /admin/categorias` e `PATCH /admin/categorias/{id}` */
export interface CriarCategoriaRequisicao {
  nome: string;
}
export type AlterarCategoriaRequisicao = CriarCategoriaRequisicao;

/** Item de `GET /admin/regras-categorizacao`, na ordem de `ordem`. */
export interface RegraCategorizacaoResposta {
  id: string;
  categoriaId: string;
  categoria: string;
  padraoDescricao: string;
  ordem: number;
}

/** `POST /admin/regras-categorizacao` */
export interface CriarRegraCategorizacaoRequisicao {
  categoriaId: string;
  padraoDescricao: string;
  ordem: number;
}

/** Item de `GET /admin/usuarios`, sem dado financeiro. Espaço e plano são nulos para o administrador. */
export interface UsuarioAdminResposta {
  id: string;
  nome: string;
  email: string;
  papelSistema: PapelSistema;
  status: StatusUsuario;
  criadoEm: DataHora;
  espacoId: string | null;
  espaco: string | null;
  papelEspaco: PapelEspaco | null;
  plano: Plano | null;
}

export type ConsultaUsuariosAdmin = ConsultaPaginada;

/** `PATCH /admin/usuarios/{id}`, com ao menos um dos dois campos. O plano vale para o espaço do usuário. */
export interface AlterarUsuarioAdminRequisicao {
  status?: StatusUsuario;
  plano?: Plano;
}

export interface ConexoesPorInstituicao {
  instituicaoId: string;
  nome: string;
  quantidade: number;
}

/** `GET /admin/metricas`: só contagens (R13). */
export interface MetricasResposta {
  usuarios: number;
  conexoesPorInstituicao: ConexoesPorInstituicao[];
  /** Percentual inteiro, truncado para baixo, de `calcularTaxaCategorizacaoAutomatica`. */
  taxaCategorizacaoAutomatica: number;
}
