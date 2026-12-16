import { Injectable } from '@nestjs/common';
import type { MeResposta, PapelEspaco, PapelSistema, StatusUsuario } from '@norte/domain';
import { Prisma } from '../generated/prisma/client.js';
import { lerDataHora } from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ClienteBanco } from '../prisma/transacao-banco.js';

export interface MembroDoUsuario {
  espacoId: string;
  papel: PapelEspaco;
}

/** O que o guard confere a cada requisição. */
export interface SessaoUsuario {
  status: StatusUsuario;
  papelSistema: PapelSistema;
  membro: MembroDoUsuario | null;
}

export interface CredencialUsuario extends SessaoUsuario {
  id: string;
  senhaHash: string;
}

export interface NovoUsuarioComEspaco {
  nome: string;
  email: string;
  senhaHash: string;
  nomeEspaco: string;
}

/** Quem é o usuário, para o aceite de convite, a remoção de membro e a exclusão de conta. */
export interface IdentidadeUsuario {
  id: string;
  nome: string;
  email: string;
  papelSistema: PapelSistema;
}

export interface NovoUsuario {
  nome: string;
  email: string;
  senhaHash: string;
}

const SELECAO_MEMBRO = { select: { espacoId: true, papel: true } } as const;

/** Usuários e vínculo com o espaço. Não toca dado financeiro, por isso não recebe `espacoId`. */
@Injectable()
export class UsuarioRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarSessao(usuarioId: string): Promise<SessaoUsuario | null> {
    return this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: { status: true, papelSistema: true, membro: SELECAO_MEMBRO },
    });
  }

  buscarCredencialPorEmail(email: string): Promise<CredencialUsuario | null> {
    return this.prisma.usuario.findUnique({
      where: { email },
      select: {
        id: true,
        senhaHash: true,
        status: true,
        papelSistema: true,
        membro: SELECAO_MEMBRO,
      },
    });
  }

  buscarIdentidade(usuarioId: string): Promise<IdentidadeUsuario | null> {
    return this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: { id: true, nome: true, email: true, papelSistema: true },
    });
  }

  /** Usuário `USUARIO` sem espaço, criado no aceite de convite; quem chama cria o vínculo. */
  async criar(novo: NovoUsuario, cliente: ClienteBanco): Promise<string> {
    const { id } = await cliente.usuario.create({ data: novo, select: { id: true } });
    return id;
  }

  /** R15, depois de apagados o vínculo, as conexões e a autoria da auditoria. */
  async apagar(usuarioId: string, cliente: ClienteBanco): Promise<void> {
    await cliente.usuario.delete({ where: { id: usuarioId } });
  }

  async existeEmail(email: string): Promise<boolean> {
    return (await this.prisma.usuario.count({ where: { email } })) > 0;
  }

  /**
   * Cria o usuário `USUARIO`, um espaço Free e o vínculo de titular, numa transação. Devolve nulo
   * quando o e-mail já existe (inclusive numa corrida entre dois cadastros).
   */
  async criarComEspaco(
    novo: NovoUsuarioComEspaco,
  ): Promise<{ usuarioId: string; espacoId: string } | null> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const usuario = await tx.usuario.create({
          data: { nome: novo.nome, email: novo.email, senhaHash: novo.senhaHash },
          select: { id: true },
        });
        const espaco = await tx.espaco.create({
          data: { nome: novo.nomeEspaco, plano: 'FREE' },
          select: { id: true },
        });
        await tx.membroEspaco.create({
          data: { espacoId: espaco.id, usuarioId: usuario.id, papel: 'TITULAR' },
        });
        return { usuarioId: usuario.id, espacoId: espaco.id };
      });
    } catch (erro) {
      if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
        return null;
      }
      throw erro;
    }
  }

  async buscarMe(usuarioId: string): Promise<MeResposta | null> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: {
        id: true,
        nome: true,
        email: true,
        papelSistema: true,
        status: true,
        criadoEm: true,
        membro: { select: { papel: true, espaco: true } },
      },
    });
    if (!usuario) {
      return null;
    }
    const { membro, criadoEm, ...dados } = usuario;
    return {
      usuario: { ...dados, criadoEm: lerDataHora(criadoEm) },
      espaco:
        membro && usuario.papelSistema !== 'ADMIN'
          ? {
              id: membro.espaco.id,
              nome: membro.espaco.nome,
              plano: membro.espaco.plano,
              papel: membro.papel,
              criadoEm: lerDataHora(membro.espaco.criadoEm),
            }
          : null,
    };
  }
}
