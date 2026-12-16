import { Injectable } from '@nestjs/common';
import type { AlertaCalculado } from '@norte/domain';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AlertaRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Upsert por `(espaco_id, chave)` (ADR-11). Um alerta novo nasce não lido; um existente recebe só
   * a mensagem nova, sem tocar em `lido`. Nada é apagado.
   */
  async gravarPorChave(espacoId: string, alertas: readonly AlertaCalculado[]): Promise<void> {
    await this.prisma.$transaction(
      alertas.map((alerta) =>
        this.prisma.alerta.upsert({
          where: { espacoId_chave: { espacoId, chave: alerta.chave } },
          update: { mensagem: alerta.mensagem },
          create: { espacoId, tipo: alerta.tipo, chave: alerta.chave, mensagem: alerta.mensagem },
        }),
      ),
    );
  }
}
