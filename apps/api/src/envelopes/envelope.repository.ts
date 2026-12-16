import { Injectable } from '@nestjs/common';
import { ordenarEnvelopes, type EnvelopeEntrada, type Mes } from '@norte/domain';
import { Prisma } from '../generated/prisma/client.js';
import { gravarCentavos, lerCentavos } from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ClienteBanco } from '../prisma/transacao-banco.js';

const SELECAO_ENVELOPE = {
  id: true,
  categoriaId: true,
  mes: true,
  limite: true,
  categoria: { select: { nome: true } },
} as const satisfies Prisma.EnvelopeSelect;

type EnvelopeLido = Prisma.EnvelopeGetPayload<{ select: typeof SELECAO_ENVELOPE }>;

function converterEnvelope(envelope: EnvelopeLido): EnvelopeEntrada {
  return {
    id: envelope.id,
    categoriaId: envelope.categoriaId,
    categoria: envelope.categoria.nome,
    mes: envelope.mes,
    limiteCentavos: lerCentavos(envelope.limite),
  };
}

export interface NovoEnvelope {
  categoriaId: string;
  mes: Mes;
  limiteCentavos: number;
}

@Injectable()
export class EnvelopeRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Envelopes do espaço, de um mês ou de todos, com o nome da categoria. */
  async listarEntradas(espacoId: string, mes?: Mes): Promise<EnvelopeEntrada[]> {
    const envelopes = await this.prisma.envelope.findMany({
      where: mes === undefined ? { espacoId } : { espacoId, mes },
      select: SELECAO_ENVELOPE,
    });
    return ordenarEnvelopes(envelopes.map(converterEnvelope));
  }

  async buscarPorId(espacoId: string, envelopeId: string): Promise<EnvelopeEntrada | null> {
    const envelope = await this.prisma.envelope.findFirst({
      where: { id: envelopeId, espacoId },
      select: SELECAO_ENVELOPE,
    });
    return envelope ? converterEnvelope(envelope) : null;
  }

  /** Devolve nulo quando o espaço já tem envelope da categoria no mês, inclusive numa corrida. */
  async criar(espacoId: string, novo: NovoEnvelope): Promise<string | null> {
    try {
      const { id } = await this.prisma.envelope.create({
        data: {
          espacoId,
          categoriaId: novo.categoriaId,
          mes: novo.mes,
          limite: gravarCentavos(novo.limiteCentavos),
        },
        select: { id: true },
      });
      return id;
    } catch (erro) {
      if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
        return null;
      }
      throw erro;
    }
  }

  async alterarLimite(espacoId: string, envelopeId: string, limiteCentavos: number): Promise<void> {
    await this.prisma.envelope.updateMany({
      where: { id: envelopeId, espacoId },
      data: { limite: gravarCentavos(limiteCentavos) },
    });
  }

  async apagar(espacoId: string, envelopeId: string, cliente: ClienteBanco): Promise<void> {
    await cliente.envelope.deleteMany({ where: { id: envelopeId, espacoId } });
  }

  async apagarDoEspaco(espacoId: string, cliente: ClienteBanco): Promise<void> {
    await cliente.envelope.deleteMany({ where: { espacoId } });
  }
}
