import { Injectable } from '@nestjs/common';
import type { RecorrenciaEntrada } from '@norte/domain';
import { lerCentavos } from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ClienteBanco } from '../prisma/transacao-banco.js';

@Injectable()
export class RecorrenciaRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listarEntradas(espacoId: string): Promise<RecorrenciaEntrada[]> {
    const recorrencias = await this.prisma.recorrencia.findMany({
      where: { espacoId },
      select: {
        id: true,
        contaId: true,
        descricao: true,
        valorEstimado: true,
        diaPrevisto: true,
      },
      orderBy: [{ diaPrevisto: 'asc' }, { id: 'asc' }],
    });
    return recorrencias.map(({ valorEstimado, ...recorrencia }) => ({
      ...recorrencia,
      valorEstimadoCentavos: lerCentavos(valorEstimado),
    }));
  }

  async apagarDaConexao(espacoId: string, conexaoId: string, cliente: ClienteBanco): Promise<void> {
    await cliente.recorrencia.deleteMany({ where: { espacoId, conta: { conexaoId } } });
  }
}
