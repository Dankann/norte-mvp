import { Injectable } from '@nestjs/common';
import { ordenarContas, type ContaEntrada, type ContaResposta } from '@norte/domain';
import type { Prisma } from '../generated/prisma/client.js';
import { lerCentavos, lerCentavosOpcional } from '../prisma/conversoes.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ClienteBanco } from '../prisma/transacao-banco.js';

const SELECAO_CONTA = {
  id: true,
  conexaoId: true,
  tipo: true,
  apelido: true,
  saldo: true,
  limite: true,
  diaFechamento: true,
  diaVencimento: true,
  conexao: { select: { instituicaoId: true, instituicao: { select: { nome: true } } } },
} as const satisfies Prisma.ContaSelect;

type ContaLida = Prisma.ContaGetPayload<{ select: typeof SELECAO_CONTA }>;

function converterConta(conta: ContaLida): ContaResposta {
  return {
    id: conta.id,
    conexaoId: conta.conexaoId,
    instituicaoId: conta.conexao.instituicaoId,
    instituicao: conta.conexao.instituicao.nome,
    tipo: conta.tipo,
    apelido: conta.apelido,
    saldoCentavos: lerCentavos(conta.saldo),
    limiteCentavos: lerCentavosOpcional(conta.limite),
    diaFechamento: conta.diaFechamento,
    diaVencimento: conta.diaVencimento,
  };
}

/** Conta não tem `espaco_id`: o filtro de espaço passa pela conexão (ADR-06). */
export function filtrarContasDoEspaco(espacoId: string): Prisma.ContaWhereInput {
  return { conexao: { espacoId } };
}

@Injectable()
export class ContaRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listar(espacoId: string): Promise<ContaResposta[]> {
    const contas = await this.prisma.conta.findMany({
      where: filtrarContasDoEspaco(espacoId),
      select: SELECAO_CONTA,
    });
    return ordenarContas(contas.map(converterConta));
  }

  async buscarPorId(espacoId: string, contaId: string): Promise<ContaResposta | null> {
    const conta = await this.prisma.conta.findFirst({
      where: { id: contaId, ...filtrarContasDoEspaco(espacoId) },
      select: SELECAO_CONTA,
    });
    return conta ? converterConta(conta) : null;
  }

  /** Contas de uma conexão, com o apelido que as reencontra na sincronização. */
  listarDaConexao(
    espacoId: string,
    conexaoId: string,
    cliente: ClienteBanco = this.prisma,
  ): Promise<{ id: string; apelido: string }[]> {
    return cliente.conta.findMany({
      where: { conexaoId, ...filtrarContasDoEspaco(espacoId) },
      select: { id: true, apelido: true },
    });
  }

  async apagarDaConexao(espacoId: string, conexaoId: string, cliente: ClienteBanco): Promise<void> {
    await cliente.conta.deleteMany({ where: { conexaoId, ...filtrarContasDoEspaco(espacoId) } });
  }

  /** Contas no formato que as funções de cálculo do domínio recebem. */
  async listarEntradas(espacoId: string): Promise<ContaEntrada[]> {
    const contas = await this.listar(espacoId);
    return contas.map((conta) => ({
      id: conta.id,
      tipo: conta.tipo,
      apelido: conta.apelido,
      saldoCentavos: conta.saldoCentavos,
      limiteCentavos: conta.limiteCentavos,
      instituicaoId: conta.instituicaoId,
      instituicao: conta.instituicao,
    }));
  }
}
