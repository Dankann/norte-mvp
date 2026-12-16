import { Injectable } from '@nestjs/common';
import { lerEscopos, ordenarConexoes, type ConexaoResposta } from '@norte/domain';
import type { Prisma } from '../generated/prisma/client.js';
import { lerDataHora, lerDataHoraOpcional } from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';

const SELECAO_CONEXAO = {
  id: true,
  instituicaoId: true,
  usuarioId: true,
  escopos: true,
  status: true,
  consentidoEm: true,
  expiraEm: true,
  ultimaSincEm: true,
  instituicao: { select: { nome: true, tipo: true } },
  usuario: { select: { nome: true } },
} as const satisfies Prisma.ConexaoSelect;

type ConexaoLida = Prisma.ConexaoGetPayload<{ select: typeof SELECAO_CONEXAO }>;

function converterConexao(conexao: ConexaoLida): ConexaoResposta {
  return {
    id: conexao.id,
    instituicaoId: conexao.instituicaoId,
    instituicao: conexao.instituicao.nome,
    tipoInstituicao: conexao.instituicao.tipo,
    usuarioId: conexao.usuarioId,
    usuario: conexao.usuario.nome,
    escopos: lerEscopos(conexao.escopos),
    status: conexao.status,
    consentidoEm: lerDataHora(conexao.consentidoEm),
    expiraEm: lerDataHora(conexao.expiraEm),
    ultimaSincEm: lerDataHoraOpcional(conexao.ultimaSincEm),
  };
}

/**
 * Padrão de isolamento (R1, ADR-06): todo método recebe `espacoId` como primeiro parâmetro e o
 * coloca no `where`. Buscar por id de outro espaço devolve nulo, e o service responde 404.
 */
@Injectable()
export class ConexaoRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listar(espacoId: string): Promise<ConexaoResposta[]> {
    const conexoes = await this.prisma.conexao.findMany({
      where: { espacoId },
      select: SELECAO_CONEXAO,
    });
    return ordenarConexoes(conexoes.map(converterConexao));
  }

  async buscarPorId(espacoId: string, conexaoId: string): Promise<ConexaoResposta | null> {
    const conexao = await this.prisma.conexao.findFirst({
      where: { id: conexaoId, espacoId },
      select: SELECAO_CONEXAO,
    });
    return conexao ? converterConexao(conexao) : null;
  }
}
