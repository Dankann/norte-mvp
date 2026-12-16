import { Injectable } from '@nestjs/common';
import type { Plano } from '@norte/domain';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class EspacoRepository {
  constructor(private readonly prisma: PrismaService) {}

  async obterPlano(espacoId: string): Promise<Plano | null> {
    const espaco = await this.prisma.espaco.findUnique({
      where: { id: espacoId },
      select: { plano: true },
    });
    return espaco?.plano ?? null;
  }
}
