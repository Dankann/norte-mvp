import { Injectable } from '@nestjs/common';
import type { EstadoDemonstracao } from '@norte/fixtures';
import { serializarEscopos, type PapelSistema } from '@norte/domain';
import { gravarCentavos, gravarCentavosOpcional, gravarData } from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface UsuarioComHash {
  id: string;
  nome: string;
  email: string;
  papelSistema: PapelSistema;
  senhaHash: string;
}

export type CargaParaGravar = Omit<EstadoDemonstracao, 'hoje' | 'usuarios'> & {
  usuarios: UsuarioComHash[];
};

export interface ContagemDoEspaco {
  espaco: string;
  conexoes: number;
  contas: number;
  faturas: number;
  transacoes: number;
  recorrencias: number;
  envelopes: number;
  alertas: number;
}

const TEMPO_MAXIMO_TRANSACAO_MS = 60_000;

/** Grava a carga inicial do seed. Não é usado pela API em execução. */
@Injectable()
export class CargaInicialRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Apaga todas as linhas, das dependentes para as principais, e grava a carga, numa única
   * transação. Rodar duas vezes deixa o banco igual, com ids novos nas linhas sem id fixo.
   */
  async substituirTudo(carga: CargaParaGravar): Promise<void> {
    await this.prisma.$transaction(
      async (tx) => {
        await tx.alerta.deleteMany();
        await tx.registroAuditoria.deleteMany();
        await tx.transacao.deleteMany();
        await tx.recorrencia.deleteMany();
        await tx.fatura.deleteMany();
        await tx.conta.deleteMany();
        await tx.conexao.deleteMany();
        await tx.envelope.deleteMany();
        await tx.convite.deleteMany();
        await tx.membroEspaco.deleteMany();
        await tx.espaco.deleteMany();
        await tx.usuario.deleteMany();
        await tx.regraCategorizacao.deleteMany();
        await tx.categoria.deleteMany();
        await tx.instituicao.deleteMany();

        await tx.instituicao.createMany({
          data: carga.instituicoes.map(({ id, nome, tipo, ativa }) => ({ id, nome, tipo, ativa })),
        });
        await tx.categoria.createMany({
          data: carga.categorias.map(({ id, nome }) => ({ id, nome })),
        });
        await tx.regraCategorizacao.createMany({ data: [...carga.regras] });
        await tx.usuario.createMany({ data: carga.usuarios });
        await tx.espaco.createMany({
          data: carga.espacos.map(({ id, nome, plano }) => ({ id, nome, plano })),
        });
        await tx.membroEspaco.createMany({ data: [...carga.membros] });
        await tx.conexao.createMany({
          data: carga.conexoes.map((conexao) => ({
            ...conexao,
            escopos: serializarEscopos(conexao.escopos),
          })),
        });
        await tx.conta.createMany({
          data: carga.contas.map(({ saldoCentavos, limiteCentavos, ...conta }) => ({
            ...conta,
            saldo: gravarCentavos(saldoCentavos),
            limite: gravarCentavosOpcional(limiteCentavos),
          })),
        });
        await tx.fatura.createMany({
          data: carga.faturas.map(
            ({ valorParcialCentavos, fechamento, vencimento, ...fatura }) => ({
              ...fatura,
              fechamento: gravarData(fechamento),
              vencimento: gravarData(vencimento),
              valorParcial: gravarCentavos(valorParcialCentavos),
            }),
          ),
        });
        await tx.transacao.createMany({
          data: carga.transacoes.map(({ valorCentavos, data, ...transacao }) => ({
            ...transacao,
            data: gravarData(data),
            valor: gravarCentavos(valorCentavos),
          })),
        });
        await tx.recorrencia.createMany({
          data: carga.recorrencias.map(({ valorEstimadoCentavos, ...recorrencia }) => ({
            ...recorrencia,
            valorEstimado: gravarCentavos(valorEstimadoCentavos),
          })),
        });
        await tx.envelope.createMany({
          data: carga.envelopes.map(({ limiteCentavos, ...envelope }) => ({
            ...envelope,
            limite: gravarCentavos(limiteCentavos),
          })),
        });
      },
      { timeout: TEMPO_MAXIMO_TRANSACAO_MS },
    );
  }

  /** Linhas gravadas por espaço, para o resumo do seed. */
  async contarPorEspaco(): Promise<ContagemDoEspaco[]> {
    const espacos = await this.prisma.espaco.findMany({
      select: { id: true, nome: true },
      orderBy: { nome: 'asc' },
    });
    return Promise.all(
      espacos.map(async ({ id, nome }) => {
        const daConexao = { conexao: { espacoId: id } };
        const [conexoes, contas, faturas, transacoes, recorrencias, envelopes, alertas] =
          await Promise.all([
            this.prisma.conexao.count({ where: { espacoId: id } }),
            this.prisma.conta.count({ where: daConexao }),
            this.prisma.fatura.count({ where: { conta: daConexao } }),
            this.prisma.transacao.count({ where: { conta: daConexao } }),
            this.prisma.recorrencia.count({ where: { espacoId: id } }),
            this.prisma.envelope.count({ where: { espacoId: id } }),
            this.prisma.alerta.count({ where: { espacoId: id } }),
          ]);
        return {
          espaco: nome,
          conexoes,
          contas,
          faturas,
          transacoes,
          recorrencias,
          envelopes,
          alertas,
        };
      }),
    );
  }
}
