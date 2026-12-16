import { Injectable } from '@nestjs/common';
import type { TransacaoEntrada } from '@norte/domain';
import { lerCentavos, lerData } from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Transação não tem `espaco_id`: o filtro passa pela conta e pela conexão (ADR-06). */
@Injectable()
export class TransacaoRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listarEntradas(espacoId: string): Promise<TransacaoEntrada[]> {
    const transacoes = await this.prisma.transacao.findMany({
      where: { conta: { conexao: { espacoId } } },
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
}
