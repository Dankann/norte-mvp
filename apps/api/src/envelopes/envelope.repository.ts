import { Injectable } from '@nestjs/common';
import { ordenarEnvelopes, type EnvelopeEntrada } from '@norte/domain';
import { lerCentavos } from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class EnvelopeRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Envelopes de todos os meses do espaço, com o nome da categoria. */
  async listarEntradas(espacoId: string): Promise<EnvelopeEntrada[]> {
    const envelopes = await this.prisma.envelope.findMany({
      where: { espacoId },
      select: {
        id: true,
        categoriaId: true,
        mes: true,
        limite: true,
        categoria: { select: { nome: true } },
      },
    });
    return ordenarEnvelopes(
      envelopes.map((envelope) => ({
        id: envelope.id,
        categoriaId: envelope.categoriaId,
        categoria: envelope.categoria.nome,
        mes: envelope.mes,
        limiteCentavos: lerCentavos(envelope.limite),
      })),
    );
  }
}
