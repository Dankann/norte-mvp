import { Injectable } from '@nestjs/common';
import type { FaturaEntrada } from '@norte/domain';
import { lerCentavos, lerData } from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';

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
}
