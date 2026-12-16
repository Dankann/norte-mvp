import { Injectable } from '@nestjs/common';
import type { DataHora, MembroResposta, PapelEspaco, Plano } from '@norte/domain';
import { lerDataHora } from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ClienteBanco } from '../prisma/transacao-banco.js';

export interface EspacoLido {
  id: string;
  nome: string;
  plano: Plano;
  criadoEm: DataHora;
}

/** O espaço e os vínculos de membro. Todo método recebe o `espacoId` primeiro (ADR-06). */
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

  async buscar(espacoId: string): Promise<EspacoLido | null> {
    const espaco = await this.prisma.espaco.findUnique({
      where: { id: espacoId },
      select: { id: true, nome: true, plano: true, criadoEm: true },
    });
    return espaco ? { ...espaco, criadoEm: lerDataHora(espaco.criadoEm) } : null;
  }

  /** Só o agendador percorre todos os espaços. */
  async listarIds(): Promise<string[]> {
    const espacos = await this.prisma.espaco.findMany({
      select: { id: true },
      orderBy: { id: 'asc' },
    });
    return espacos.map((espaco) => espaco.id);
  }

  async listarMembros(espacoId: string): Promise<MembroResposta[]> {
    const membros = await this.prisma.membroEspaco.findMany({
      where: { espacoId },
      select: { usuarioId: true, papel: true, usuario: { select: { nome: true, email: true } } },
    });
    return membros.map(({ usuario, ...membro }) => ({ ...membro, ...usuario }));
  }

  /** Espaço Free novo com o usuário como titular. Devolve o id do espaço. */
  async criarComTitular(nome: string, usuarioId: string, cliente: ClienteBanco): Promise<string> {
    const { id } = await cliente.espaco.create({
      data: { nome, plano: 'FREE', membros: { create: { usuarioId, papel: 'TITULAR' } } },
      select: { id: true },
    });
    return id;
  }

  async adicionarMembro(
    espacoId: string,
    usuarioId: string,
    papel: PapelEspaco,
    cliente: ClienteBanco,
  ): Promise<void> {
    await cliente.membroEspaco.create({ data: { espacoId, usuarioId, papel } });
  }

  async removerMembro(espacoId: string, usuarioId: string, cliente: ClienteBanco): Promise<void> {
    await cliente.membroEspaco.deleteMany({ where: { espacoId, usuarioId } });
  }

  /** R15: o segundo titular que fica passa a ser o titular. */
  async promoverATitular(
    espacoId: string,
    usuarioId: string,
    cliente: ClienteBanco,
  ): Promise<void> {
    await cliente.membroEspaco.updateMany({
      where: { espacoId, usuarioId },
      data: { papel: 'TITULAR' },
    });
  }

  /** O último passo da remoção do espaço, depois dos dados, dos convites e da auditoria. */
  async apagarComMembros(espacoId: string, cliente: ClienteBanco): Promise<void> {
    await cliente.membroEspaco.deleteMany({ where: { espacoId } });
    await cliente.espaco.delete({ where: { id: espacoId } });
  }
}
