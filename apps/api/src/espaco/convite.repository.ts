import { Injectable } from '@nestjs/common';
import type { ConviteResposta } from '@norte/domain';
import { lerDataHora } from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ClienteBanco } from '../prisma/transacao-banco.js';

const SELECAO_CONVITE = {
  id: true,
  email: true,
  token: true,
  status: true,
  expiraEm: true,
} as const;

export interface ConviteDoToken extends ConviteResposta {
  espacoId: string;
}

export interface NovoConvite {
  email: string;
  token: string;
  expiraEm: string;
}

@Injectable()
export class ConviteRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Convites do espaço, o mais recente primeiro: todos valem 7 dias, então `expira_em` ordena. */
  async listar(espacoId: string): Promise<ConviteResposta[]> {
    const convites = await this.prisma.convite.findMany({
      where: { espacoId },
      select: SELECAO_CONVITE,
      orderBy: [{ expiraEm: 'desc' }, { id: 'asc' }],
    });
    return convites.map((convite) => ({ ...convite, expiraEm: lerDataHora(convite.expiraEm) }));
  }

  /**
   * O aceite chega por uma rota pública, só com o token do convite. O espaço sai do próprio
   * convite, e não do token de acesso.
   */
  async buscarPorToken(token: string): Promise<ConviteDoToken | null> {
    const convite = await this.prisma.convite.findUnique({
      where: { token },
      select: { ...SELECAO_CONVITE, espacoId: true },
    });
    return convite ? { ...convite, expiraEm: lerDataHora(convite.expiraEm) } : null;
  }

  async criar(
    espacoId: string,
    novo: NovoConvite,
    cliente: ClienteBanco,
  ): Promise<ConviteResposta> {
    const convite = await cliente.convite.create({
      data: { espacoId, ...novo, status: 'PENDENTE' },
      select: SELECAO_CONVITE,
    });
    return { ...convite, expiraEm: lerDataHora(convite.expiraEm) };
  }

  /** R3: `PENDENTE` vencido vira `EXPIRADO` na leitura ou na tentativa de aceite. */
  async marcarExpirados(espacoId: string, conviteIds: readonly string[]): Promise<void> {
    await this.prisma.convite.updateMany({
      where: { id: { in: [...conviteIds] }, espacoId, status: 'PENDENTE' },
      data: { status: 'EXPIRADO' },
    });
  }

  async marcarAceito(espacoId: string, conviteId: string, cliente: ClienteBanco): Promise<void> {
    await cliente.convite.updateMany({
      where: { id: conviteId, espacoId },
      data: { status: 'ACEITO' },
    });
  }

  async apagarDoEspaco(espacoId: string, cliente: ClienteBanco): Promise<void> {
    await cliente.convite.deleteMany({ where: { espacoId } });
  }
}
