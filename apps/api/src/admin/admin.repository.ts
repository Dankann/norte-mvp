import { Injectable } from '@nestjs/common';
import type {
  AlterarInstituicaoRequisicao,
  CategoriaResposta,
  CriarInstituicaoRequisicao,
  CriarRegraCategorizacaoRequisicao,
  InstituicaoResposta,
  Plano,
  RegraCategorizacaoResposta,
  StatusUsuario,
  UsuarioAdminResposta,
} from '@norte/domain';
import { Prisma } from '../generated/prisma/client.js';
import { lerDataHora } from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';

const SELECAO_INSTITUICAO = { id: true, nome: true, tipo: true, ativa: true } as const;
const SELECAO_CATEGORIA = { id: true, nome: true } as const;
const SELECAO_REGRA = {
  id: true,
  categoriaId: true,
  padraoDescricao: true,
  ordem: true,
  categoria: { select: { nome: true } },
} as const satisfies Prisma.RegraCategorizacaoSelect;
const SELECAO_USUARIO = {
  id: true,
  nome: true,
  email: true,
  papelSistema: true,
  status: true,
  criadoEm: true,
  membro: { select: { papel: true, espaco: { select: { id: true, nome: true, plano: true } } } },
} as const satisfies Prisma.UsuarioSelect;

type RegraLida = Prisma.RegraCategorizacaoGetPayload<{ select: typeof SELECAO_REGRA }>;
type UsuarioLido = Prisma.UsuarioGetPayload<{ select: typeof SELECAO_USUARIO }>;

function converterRegra({ categoria, ...regra }: RegraLida): RegraCategorizacaoResposta {
  return { ...regra, categoria: categoria.nome };
}

/** Sem dado financeiro: nome, e-mail, papel, status, espaço e plano (R13). */
function converterUsuario({ membro, criadoEm, ...usuario }: UsuarioLido): UsuarioAdminResposta {
  return {
    ...usuario,
    criadoEm: lerDataHora(criadoEm),
    espacoId: membro?.espaco.id ?? null,
    espaco: membro?.espaco.nome ?? null,
    papelEspaco: membro?.papel ?? null,
    plano: membro?.espaco.plano ?? null,
  };
}

/** Nome repetido cai no índice único e volta como nulo, para o service responder 409. */
async function nuloSeRepetido<T>(escrita: Promise<T>): Promise<T | null> {
  try {
    return await escrita;
  } catch (erro) {
    if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
      return null;
    }
    throw erro;
  }
}

/**
 * Leituras e escritas do administrador: o catálogo, os usuários e as contagens das métricas. Não
 * recebe `espacoId` porque não lê dado financeiro de um espaço; das transações, as métricas leem
 * só a categoria e a marca de reclassificação, sem valor, descrição nem espaço.
 */
@Injectable()
export class AdminRepository {
  constructor(private readonly prisma: PrismaService) {}

  listarInstituicoes(): Promise<InstituicaoResposta[]> {
    return this.prisma.instituicao.findMany({ select: SELECAO_INSTITUICAO });
  }

  criarInstituicao(dados: CriarInstituicaoRequisicao): Promise<InstituicaoResposta> {
    return this.prisma.instituicao.create({ data: dados, select: SELECAO_INSTITUICAO });
  }

  async alterarInstituicao(
    instituicaoId: string,
    dados: AlterarInstituicaoRequisicao,
  ): Promise<InstituicaoResposta | null> {
    const { count } = await this.prisma.instituicao.updateMany({
      where: { id: instituicaoId },
      data: dados,
    });
    return count === 0
      ? null
      : this.prisma.instituicao.findUnique({
          where: { id: instituicaoId },
          select: SELECAO_INSTITUICAO,
        });
  }

  listarCategorias(): Promise<CategoriaResposta[]> {
    return this.prisma.categoria.findMany({ select: SELECAO_CATEGORIA });
  }

  buscarCategoriaPorNome(nome: string): Promise<CategoriaResposta | null> {
    return this.prisma.categoria.findUnique({ where: { nome }, select: SELECAO_CATEGORIA });
  }

  /** Nulo quando o nome já existe. */
  criarCategoria(nome: string): Promise<CategoriaResposta | null> {
    return nuloSeRepetido(
      this.prisma.categoria.create({ data: { nome }, select: SELECAO_CATEGORIA }),
    );
  }

  /** `undefined` quando a categoria não existe; nulo quando o nome novo já existe. */
  async alterarCategoria(
    categoriaId: string,
    nome: string,
  ): Promise<CategoriaResposta | null | undefined> {
    if ((await this.prisma.categoria.count({ where: { id: categoriaId } })) === 0) {
      return undefined;
    }
    return nuloSeRepetido(
      this.prisma.categoria.update({
        where: { id: categoriaId },
        data: { nome },
        select: SELECAO_CATEGORIA,
      }),
    );
  }

  async listarRegras(): Promise<RegraCategorizacaoResposta[]> {
    const regras = await this.prisma.regraCategorizacao.findMany({ select: SELECAO_REGRA });
    return regras.map(converterRegra);
  }

  /** Só grava a regra: as transações já importadas não são recategorizadas (R7). */
  async criarRegra(dados: CriarRegraCategorizacaoRequisicao): Promise<RegraCategorizacaoResposta> {
    return converterRegra(
      await this.prisma.regraCategorizacao.create({ data: dados, select: SELECAO_REGRA }),
    );
  }

  /** Devolve falso quando a regra não existe. */
  async apagarRegra(regraId: string): Promise<boolean> {
    const { count } = await this.prisma.regraCategorizacao.deleteMany({ where: { id: regraId } });
    return count > 0;
  }

  async listarUsuarios(): Promise<UsuarioAdminResposta[]> {
    const usuarios = await this.prisma.usuario.findMany({ select: SELECAO_USUARIO });
    return usuarios.map(converterUsuario);
  }

  async buscarUsuario(usuarioId: string): Promise<UsuarioAdminResposta | null> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: SELECAO_USUARIO,
    });
    return usuario ? converterUsuario(usuario) : null;
  }

  /** O status é do usuário; o plano é do espaço dele. As duas mudanças vão juntas. */
  async alterarUsuario(
    usuarioId: string,
    alteracao: { status?: StatusUsuario; plano?: { espacoId: string; valor: Plano } },
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      if (alteracao.status !== undefined) {
        await tx.usuario.update({ where: { id: usuarioId }, data: { status: alteracao.status } });
      }
      if (alteracao.plano !== undefined) {
        await tx.espaco.update({
          where: { id: alteracao.plano.espacoId },
          data: { plano: alteracao.plano.valor },
        });
      }
    });
  }

  contarUsuarios(): Promise<number> {
    return this.prisma.usuario.count();
  }

  /** Todas as conexões, de qualquer status, agrupadas pela instituição. */
  async contarConexoesPorInstituicao(): Promise<{ instituicaoId: string; quantidade: number }[]> {
    const grupos = await this.prisma.conexao.groupBy({
      by: ['instituicaoId'],
      _count: { _all: true },
    });
    return grupos.map((grupo) => ({
      instituicaoId: grupo.instituicaoId,
      quantidade: grupo._count._all,
    }));
  }

  listarCategorizacaoDasTransacoes(): Promise<
    { categoriaId: string | null; categoriaManual: boolean }[]
  > {
    return this.prisma.transacao.findMany({
      select: { categoriaId: true, categoriaManual: true },
    });
  }
}
