import { Injectable } from '@nestjs/common';
import type { AlertaCalculado, AlertaResposta } from '@norte/domain';
import { lerDataHora } from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ClienteBanco } from '../prisma/transacao-banco.js';

const SELECAO_ALERTA = {
  id: true,
  tipo: true,
  chave: true,
  mensagem: true,
  lido: true,
  criadoEm: true,
} as const;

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

  /**
   * Alertas do espaço. Os de um mesmo recálculo podem ter o mesmo `criado_em`; a chave deixa a
   * ordem entre eles estável. A ordem final é a do domínio.
   */
  async listar(espacoId: string): Promise<AlertaResposta[]> {
    const alertas = await this.prisma.alerta.findMany({
      where: { espacoId },
      select: SELECAO_ALERTA,
      orderBy: { chave: 'asc' },
    });
    return alertas.map(({ criadoEm, ...alerta }) => ({
      ...alerta,
      criadoEm: lerDataHora(criadoEm),
    }));
  }

  async buscarPorId(espacoId: string, alertaId: string): Promise<AlertaResposta | null> {
    const alerta = await this.prisma.alerta.findFirst({
      where: { id: alertaId, espacoId },
      select: SELECAO_ALERTA,
    });
    return alerta ? { ...alerta, criadoEm: lerDataHora(alerta.criadoEm) } : null;
  }

  async marcarLido(espacoId: string, alertaId: string, lido: boolean): Promise<void> {
    await this.prisma.alerta.updateMany({ where: { id: alertaId, espacoId }, data: { lido } });
  }

  /** Alertas de faturas apagadas, localizados pela chave (R5). */
  async apagarPorChaves(
    espacoId: string,
    chaves: readonly string[],
    cliente: ClienteBanco,
  ): Promise<void> {
    await cliente.alerta.deleteMany({ where: { espacoId, chave: { in: [...chaves] } } });
  }

  /** Todos os alertas do espaço, quando o espaço sai (aceite de convite e R15). */
  async apagarDoEspaco(espacoId: string, cliente: ClienteBanco): Promise<void> {
    await cliente.alerta.deleteMany({ where: { espacoId } });
  }

  /** Alertas `ENVELOPE` de um envelope apagado, de todas as faixas e meses (R10). */
  async apagarPorPrefixo(espacoId: string, prefixo: string, cliente: ClienteBanco): Promise<void> {
    await cliente.alerta.deleteMany({
      where: { espacoId, tipo: 'ENVELOPE', chave: { startsWith: prefixo } },
    });
  }
}
