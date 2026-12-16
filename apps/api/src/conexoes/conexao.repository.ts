import { Injectable } from '@nestjs/common';
import {
  lerEscopos,
  ordenarConexoes,
  serializarEscopos,
  type ConexaoResposta,
  type Escopo,
} from '@norte/domain';
import type { DadosDaConexao, TransacaoDemonstracao } from '@norte/fixtures';
import type { Prisma } from '../generated/prisma/client.js';
import {
  gravarCentavos,
  gravarCentavosOpcional,
  gravarData,
  lerDataHora,
  lerDataHoraOpcional,
} from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ClienteBanco } from '../prisma/transacao-banco.js';

const SELECAO_CONEXAO = {
  id: true,
  instituicaoId: true,
  usuarioId: true,
  escopos: true,
  status: true,
  consentidoEm: true,
  expiraEm: true,
  ultimaSincEm: true,
  instituicao: { select: { nome: true, tipo: true } },
  usuario: { select: { nome: true } },
} as const satisfies Prisma.ConexaoSelect;

type ConexaoLida = Prisma.ConexaoGetPayload<{ select: typeof SELECAO_CONEXAO }>;

function converterConexao(conexao: ConexaoLida): ConexaoResposta {
  return {
    id: conexao.id,
    instituicaoId: conexao.instituicaoId,
    instituicao: conexao.instituicao.nome,
    tipoInstituicao: conexao.instituicao.tipo,
    usuarioId: conexao.usuarioId,
    usuario: conexao.usuario.nome,
    escopos: lerEscopos(conexao.escopos),
    status: conexao.status,
    consentidoEm: lerDataHora(conexao.consentidoEm),
    expiraEm: lerDataHora(conexao.expiraEm),
    ultimaSincEm: lerDataHoraOpcional(conexao.ultimaSincEm),
  };
}

function converterTransacao(transacao: TransacaoDemonstracao) {
  const { valorCentavos, data, ...resto } = transacao;
  return { ...resto, data: gravarData(data), valor: gravarCentavos(valorCentavos) };
}

export interface NovaConexao {
  id: string;
  usuarioId: string;
  instituicaoId: string;
  escopos: readonly Escopo[];
  consentidoEm: string;
  expiraEm: string;
}

/**
 * Padrão de isolamento (R1, ADR-06): todo método recebe `espacoId` como primeiro parâmetro e o
 * coloca no `where`. Buscar por id de outro espaço devolve nulo, e o service responde 404. Os
 * métodos de escrita recebem por último o cliente de uma transação aberta pelo service.
 */
@Injectable()
export class ConexaoRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listar(espacoId: string, cliente: ClienteBanco = this.prisma): Promise<ConexaoResposta[]> {
    const conexoes = await cliente.conexao.findMany({
      where: { espacoId },
      select: SELECAO_CONEXAO,
    });
    return ordenarConexoes(conexoes.map(converterConexao));
  }

  async buscarPorId(espacoId: string, conexaoId: string): Promise<ConexaoResposta | null> {
    const conexao = await this.prisma.conexao.findFirst({
      where: { id: conexaoId, espacoId },
      select: SELECAO_CONEXAO,
    });
    return conexao ? converterConexao(conexao) : null;
  }

  /**
   * Conexões consentidas por um usuário, em qualquer espaço. Só a exclusão de conta (R15) usa, para
   * apagar também as que ficaram `REVOGADA` num espaço de onde ele foi removido.
   */
  listarConsentidasPorUsuario(
    usuarioId: string,
    cliente: ClienteBanco,
  ): Promise<{ id: string; espacoId: string }[]> {
    return cliente.conexao.findMany({
      where: { usuarioId },
      select: { id: true, espacoId: true },
    });
  }

  /** Conexão nova com tudo o que a fonte de dados entregou, já com ids e categorias. */
  async criarComDados(
    espacoId: string,
    conexao: NovaConexao,
    dados: DadosDaConexao,
    cliente: ClienteBanco,
  ): Promise<void> {
    await cliente.conexao.create({
      data: {
        ...conexao,
        espacoId,
        escopos: serializarEscopos(conexao.escopos),
        status: 'ATIVA',
        ultimaSincEm: conexao.consentidoEm,
      },
    });
    await cliente.conta.createMany({
      data: dados.contas.map(({ saldoCentavos, limiteCentavos, ...conta }) => ({
        ...conta,
        saldo: gravarCentavos(saldoCentavos),
        limite: gravarCentavosOpcional(limiteCentavos),
      })),
    });
    await cliente.fatura.createMany({
      data: dados.faturas.map(({ valorParcialCentavos, fechamento, vencimento, ...fatura }) => ({
        ...fatura,
        fechamento: gravarData(fechamento),
        vencimento: gravarData(vencimento),
        valorParcial: gravarCentavos(valorParcialCentavos),
      })),
    });
    await cliente.transacao.createMany({ data: dados.transacoes.map(converterTransacao) });
    await cliente.recorrencia.createMany({
      data: dados.recorrencias.map(({ valorEstimadoCentavos, ...recorrencia }) => ({
        ...recorrencia,
        espacoId,
        valorEstimado: gravarCentavos(valorEstimadoCentavos),
      })),
    });
  }

  /**
   * Upsert por `(conta_id, id_externo)` (ADR-12). Uma transação que já existe não muda: nem a
   * categoria manual nem a automática, porque regra nova não recategoriza o que já foi importado
   * (R7). Depois grava `ultima_sinc_em`.
   */
  async gravarSincronizacao(
    espacoId: string,
    conexaoId: string,
    transacoes: readonly TransacaoDemonstracao[],
    instante: string,
    cliente: ClienteBanco,
  ): Promise<void> {
    for (const transacao of transacoes) {
      await cliente.transacao.upsert({
        where: {
          contaId_idExterno: { contaId: transacao.contaId, idExterno: transacao.idExterno },
        },
        update: {},
        create: converterTransacao(transacao),
      });
    }
    await cliente.conexao.updateMany({
      where: { id: conexaoId, espacoId },
      data: { ultimaSincEm: instante },
    });
  }

  async marcarExpiradas(
    espacoId: string,
    conexaoIds: readonly string[],
    cliente: ClienteBanco = this.prisma,
  ): Promise<void> {
    await cliente.conexao.updateMany({
      where: { id: { in: [...conexaoIds] }, espacoId, status: 'ATIVA' },
      data: { status: 'EXPIRADA' },
    });
  }

  async renovar(
    espacoId: string,
    conexaoId: string,
    expiraEm: string,
    cliente: ClienteBanco,
  ): Promise<void> {
    await cliente.conexao.updateMany({
      where: { id: conexaoId, espacoId },
      data: { status: 'ATIVA', expiraEm },
    });
  }

  async marcarRevogada(espacoId: string, conexaoId: string, cliente: ClienteBanco): Promise<void> {
    await cliente.conexao.updateMany({
      where: { id: conexaoId, espacoId },
      data: { status: 'REVOGADA' },
    });
  }

  /** Só para a exclusão de conta (R15), depois de apagados os dados da conexão. */
  async apagar(espacoId: string, conexaoId: string, cliente: ClienteBanco): Promise<void> {
    await cliente.conexao.deleteMany({ where: { id: conexaoId, espacoId } });
  }
}
