import { Injectable } from '@nestjs/common';
import type { Data, FaturaEntrada } from '@norte/domain';
import { lerCentavos, lerData } from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ClienteBanco } from '../prisma/transacao-banco.js';

export interface FaturaDaConexao {
  id: string;
  contaId: string;
  vencimento: Data;
}

/** Fatura não tem `espaco_id`: o filtro passa pela conta e pela conexão (ADR-06). */
@Injectable()
export class FaturaRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listarEntradas(espacoId: string): Promise<FaturaEntrada[]> {
    const faturas = await this.prisma.fatura.findMany({
      where: { conta: { conexao: { espacoId } } },
      select: {
        id: true,
        contaId: true,
        vencimento: true,
        valorParcial: true,
        status: true,
        conta: { select: { apelido: true } },
      },
      orderBy: [{ vencimento: 'asc' }, { id: 'asc' }],
    });
    return faturas.map((fatura) => ({
      id: fatura.id,
      contaId: fatura.contaId,
      apelidoConta: fatura.conta.apelido,
      vencimento: lerData(fatura.vencimento),
      valorParcialCentavos: lerCentavos(fatura.valorParcial),
      status: fatura.status,
    }));
  }

  /** Faturas das contas de uma conexão: as chaves dos alertas delas e a ligação na sincronização. */
  async listarDaConexao(
    espacoId: string,
    conexaoId: string,
    cliente: ClienteBanco = this.prisma,
  ): Promise<FaturaDaConexao[]> {
    const faturas = await cliente.fatura.findMany({
      where: { conta: { conexaoId, conexao: { espacoId } } },
      select: { id: true, contaId: true, vencimento: true },
    });
    return faturas.map((fatura) => ({ ...fatura, vencimento: lerData(fatura.vencimento) }));
  }

  async apagarDaConexao(espacoId: string, conexaoId: string, cliente: ClienteBanco): Promise<void> {
    await cliente.fatura.deleteMany({ where: { conta: { conexaoId, conexao: { espacoId } } } });
  }
}
