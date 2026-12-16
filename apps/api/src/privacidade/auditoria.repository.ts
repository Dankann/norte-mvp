import { Injectable } from '@nestjs/common';
import type { AcaoAuditoria } from '@norte/domain';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ClienteBanco } from '../prisma/transacao-banco.js';

export interface NovoRegistroAuditoria {
  /** Quem fez a ação. */
  usuarioId: string | null;
  acao: AcaoAuditoria;
  /** O objeto da ação, como o nome da instituição. Nunca um valor financeiro (R12). */
  detalhe: string | null;
}

@Injectable()
export class AuditoriaRepository {
  constructor(private readonly prisma: PrismaService) {}

  async registrar(
    espacoId: string,
    registro: NovoRegistroAuditoria,
    cliente: ClienteBanco = this.prisma,
  ): Promise<void> {
    await cliente.registroAuditoria.create({ data: { espacoId, ...registro } });
  }
}
