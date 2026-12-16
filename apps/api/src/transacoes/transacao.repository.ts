import { Injectable } from '@nestjs/common';
import type { TransacaoEntrada, TransacaoResposta } from '@norte/domain';
import type { Prisma } from '../generated/prisma/client.js';
import { lerCentavos, lerData } from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ClienteBanco } from '../prisma/transacao-banco.js';

const SELECAO_TRANSACAO = {
  id: true,
  contaId: true,
  categoriaId: true,
  faturaId: true,
  compraId: true,
  idExterno: true,
  data: true,
  descricao: true,
  valor: true,
  tipo: true,
  parcelaAtual: true,
  parcelasTotal: true,
  categoriaManual: true,
  categoria: { select: { nome: true } },
  conta: {
    select: {
      apelido: true,
      conexao: { select: { instituicaoId: true, instituicao: { select: { nome: true } } } },
    },
  },
} as const satisfies Prisma.TransacaoSelect;

type TransacaoLida = Prisma.TransacaoGetPayload<{ select: typeof SELECAO_TRANSACAO }>;

function converterTransacao(transacao: TransacaoLida): TransacaoResposta {
  const { conta, categoria, valor, data, ...resto } = transacao;
  return {
    ...resto,
    conta: conta.apelido,
    instituicaoId: conta.conexao.instituicaoId,
    instituicao: conta.conexao.instituicao.nome,
    categoria: categoria?.nome ?? null,
    data: lerData(data),
    valorCentavos: lerCentavos(valor),
  };
}

/** Transação não tem `espaco_id`: o filtro passa pela conta e pela conexão (ADR-06). */
function filtrarTransacoesDoEspaco(espacoId: string): Prisma.TransacaoWhereInput {
  return { conta: { conexao: { espacoId } } };
}

@Injectable()
export class TransacaoRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Todas as transações do espaço com os nomes de exibição. Filtro e ordem ficam com o domínio. */
  async listar(espacoId: string): Promise<TransacaoResposta[]> {
    const transacoes = await this.prisma.transacao.findMany({
      where: filtrarTransacoesDoEspaco(espacoId),
      select: SELECAO_TRANSACAO,
    });
    return transacoes.map(converterTransacao);
  }

  async buscarPorId(espacoId: string, transacaoId: string): Promise<TransacaoResposta | null> {
    const transacao = await this.prisma.transacao.findFirst({
      where: { id: transacaoId, ...filtrarTransacoesDoEspaco(espacoId) },
      select: SELECAO_TRANSACAO,
    });
    return transacao ? converterTransacao(transacao) : null;
  }

  /** R7: a categoria escolhida pelo usuário nunca é trocada pela categorização automática. */
  async reclassificar(espacoId: string, transacaoId: string, categoriaId: string): Promise<void> {
    await this.prisma.transacao.updateMany({
      where: { id: transacaoId, ...filtrarTransacoesDoEspaco(espacoId) },
      data: { categoriaId, categoriaManual: true },
    });
  }

  async listarEntradas(espacoId: string): Promise<TransacaoEntrada[]> {
    const transacoes = await this.prisma.transacao.findMany({
      where: filtrarTransacoesDoEspaco(espacoId),
      select: {
        id: true,
        contaId: true,
        categoriaId: true,
        data: true,
        descricao: true,
        valor: true,
        tipo: true,
        parcelaAtual: true,
        parcelasTotal: true,
        compraId: true,
      },
      orderBy: [{ data: 'desc' }, { id: 'asc' }],
    });
    return transacoes.map(({ valor, data, ...transacao }) => ({
      ...transacao,
      data: lerData(data),
      valorCentavos: lerCentavos(valor),
    }));
  }

  /** O par `(conta_id, id_externo)` das transações já importadas de uma conexão. */
  listarChavesExternasDaConexao(
    espacoId: string,
    conexaoId: string,
    cliente: ClienteBanco = this.prisma,
  ): Promise<{ contaId: string; idExterno: string }[]> {
    return cliente.transacao.findMany({
      where: { conta: { conexaoId, conexao: { espacoId } } },
      select: { contaId: true, idExterno: true },
    });
  }

  async apagarDaConexao(espacoId: string, conexaoId: string, cliente: ClienteBanco): Promise<void> {
    await cliente.transacao.deleteMany({ where: { conta: { conexaoId, conexao: { espacoId } } } });
  }
}
