import { Injectable } from '@nestjs/common';
import type { AcaoAuditoria, RegistroAuditoriaResposta } from '@norte/domain';
import { lerDataHora } from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ClienteBanco } from '../prisma/transacao-banco.js';

export interface NovoRegistroAuditoria {
  /** Quem fez a ação. Nulo em `CONTA_EXCLUIDA`, porque o usuário sai junto (R15). */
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

  /** Registros do espaço, com o nome de quem fez. A ordem fica com o domínio. */
  async listar(espacoId: string): Promise<RegistroAuditoriaResposta[]> {
    const registros = await this.prisma.registroAuditoria.findMany({
      where: { espacoId },
      select: {
        id: true,
        espacoId: true,
        usuarioId: true,
        acao: true,
        detalhe: true,
        criadoEm: true,
        usuario: { select: { nome: true } },
      },
      orderBy: { id: 'asc' },
    });
    return registros.map(({ usuario, acao, criadoEm, ...registro }) => ({
      ...registro,
      usuario: usuario?.nome ?? null,
      acao: acao as AcaoAuditoria,
      criadoEm: lerDataHora(criadoEm),
    }));
  }

  /** A trilha sai junto com o espaço: aceite que apaga o espaço antigo e R15 de único membro. */
  async apagarDoEspaco(espacoId: string, cliente: ClienteBanco): Promise<void> {
    await cliente.registroAuditoria.deleteMany({ where: { espacoId } });
  }

  /** R15: os registros de quem excluiu a conta ficam, sem o `usuario_id`. */
  async anonimizarUsuario(usuarioId: string, cliente: ClienteBanco): Promise<void> {
    await cliente.registroAuditoria.updateMany({ where: { usuarioId }, data: { usuarioId: null } });
  }
}
