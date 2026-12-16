import { Injectable } from '@nestjs/common';
import {
  avaliarAlteracaoUsuarioAdmin,
  calcularTaxaCategorizacaoAutomatica,
  normalizarPaginacao,
  ordenarPorNome,
  ordenarRegras,
  paginar,
  validarPaginacao,
  type AlterarInstituicaoRequisicao,
  type AlterarUsuarioAdminRequisicao,
  type CategoriaResposta,
  type ConsultaUsuariosAdmin,
  type CriarInstituicaoRequisicao,
  type CriarRegraCategorizacaoRequisicao,
  type InstituicaoResposta,
  type MetricasResposta,
  type Paginado,
  type RegraCategorizacaoResposta,
  type UsuarioAdminResposta,
} from '@norte/domain';
import {
  DominioException,
  lancarSeInvalido,
  lancarSeRecusado,
} from '../comum/dominio.exception.js';
import { AdminRepository } from './admin.repository.js';

const NOME_CATEGORIA_OUTROS = 'Outros';
const MENSAGEM_CATEGORIA_REPETIDA = 'Já existe uma categoria com este nome.';

@Injectable()
export class AdminService {
  constructor(private readonly admin: AdminRepository) {}

  /** Todas as instituições, inclusive as inativas, por nome. */
  async listarInstituicoes(): Promise<InstituicaoResposta[]> {
    return ordenarPorNome(await this.admin.listarInstituicoes());
  }

  criarInstituicao(dados: CriarInstituicaoRequisicao): Promise<InstituicaoResposta> {
    return this.admin.criarInstituicao(dados);
  }

  async alterarInstituicao(
    instituicaoId: string,
    dados: AlterarInstituicaoRequisicao,
  ): Promise<InstituicaoResposta> {
    return this.exigir(await this.admin.alterarInstituicao(instituicaoId, dados));
  }

  async listarCategorias(): Promise<CategoriaResposta[]> {
    return ordenarPorNome(await this.admin.listarCategorias());
  }

  async criarCategoria(nome: string): Promise<CategoriaResposta> {
    const categoria = await this.admin.criarCategoria(nome.trim());
    if (!categoria) {
      throw new DominioException('CONFLITO', MENSAGEM_CATEGORIA_REPETIDA);
    }
    return categoria;
  }

  async alterarCategoria(categoriaId: string, nome: string): Promise<CategoriaResposta> {
    const categoria = await this.admin.alterarCategoria(categoriaId, nome.trim());
    if (categoria === null) {
      throw new DominioException('CONFLITO', MENSAGEM_CATEGORIA_REPETIDA);
    }
    return this.exigir(categoria);
  }

  async listarRegras(): Promise<RegraCategorizacaoResposta[]> {
    return ordenarRegras(await this.admin.listarRegras());
  }

  /** Regra nova vale para as próximas importações; nada é recategorizado (R7). */
  async criarRegra(dados: CriarRegraCategorizacaoRequisicao): Promise<RegraCategorizacaoResposta> {
    const categorias = await this.admin.listarCategorias();
    if (!categorias.some((categoria) => categoria.id === dados.categoriaId)) {
      throw new DominioException('NAO_ENCONTRADO', 'Categoria não encontrada.');
    }
    return this.admin.criarRegra(dados);
  }

  async apagarRegra(regraId: string): Promise<void> {
    if (!(await this.admin.apagarRegra(regraId))) {
      throw new DominioException('NAO_ENCONTRADO');
    }
  }

  /** Por nome, paginado, sem dado financeiro (R13). */
  async listarUsuarios(consulta: ConsultaUsuariosAdmin): Promise<Paginado<UsuarioAdminResposta>> {
    lancarSeInvalido(validarPaginacao(consulta));
    return paginar(
      ordenarPorNome(await this.admin.listarUsuarios()),
      normalizarPaginacao(consulta),
    );
  }

  /**
   * Bloqueia ou desbloqueia o usuário e altera o plano do espaço dele. Rebaixar para Free mantém as
   * conexões e o segundo titular; só as próximas conexões e convites passam pelo limite.
   */
  async alterarUsuario(
    usuarioId: string,
    alteracao: AlterarUsuarioAdminRequisicao,
  ): Promise<UsuarioAdminResposta> {
    const usuario = this.exigir(await this.admin.buscarUsuario(usuarioId));
    const recusa = avaliarAlteracaoUsuarioAdmin(usuario.papelSistema, alteracao);
    if (recusa?.codigo === 'ENTRADA_INVALIDA') {
      lancarSeInvalido([
        { campo: 'status', mensagem: recusa.mensagem },
        { campo: 'plano', mensagem: recusa.mensagem },
      ]);
    }
    lancarSeRecusado(recusa);
    if (alteracao.plano !== undefined && usuario.espacoId === null) {
      throw new DominioException('CONFLITO', 'O usuário não tem espaço.');
    }
    await this.admin.alterarUsuario(usuarioId, {
      status: alteracao.status,
      plano:
        alteracao.plano !== undefined && usuario.espacoId !== null
          ? { espacoId: usuario.espacoId, valor: alteracao.plano }
          : undefined,
    });
    return this.exigir(await this.admin.buscarUsuario(usuarioId));
  }

  /** Só contagens (R13): usuários, conexões por instituição e taxa de categorização automática. */
  async obterMetricas(): Promise<MetricasResposta> {
    const [usuarios, instituicoes, conexoes, transacoes, outros] = await Promise.all([
      this.admin.contarUsuarios(),
      this.listarInstituicoes(),
      this.admin.contarConexoesPorInstituicao(),
      this.admin.listarCategorizacaoDasTransacoes(),
      this.admin.buscarCategoriaPorNome(NOME_CATEGORIA_OUTROS),
    ]);
    const quantidades = new Map(conexoes.map((grupo) => [grupo.instituicaoId, grupo.quantidade]));
    return {
      usuarios,
      conexoesPorInstituicao: instituicoes.map((instituicao) => ({
        instituicaoId: instituicao.id,
        nome: instituicao.nome,
        quantidade: quantidades.get(instituicao.id) ?? 0,
      })),
      taxaCategorizacaoAutomatica: calcularTaxaCategorizacaoAutomatica(
        transacoes,
        outros?.id ?? '',
      ),
    };
  }

  private exigir<T>(valor: T | null | undefined): T {
    if (valor === null || valor === undefined) {
      throw new DominioException('NAO_ENCONTRADO');
    }
    return valor;
  }
}
