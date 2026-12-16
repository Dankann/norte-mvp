import { AlertaRepository } from '../alertas/alerta.repository.js';
import { RecorrenciaRepository } from '../comprometido/recorrencia.repository.js';
import { ConexaoRepository } from '../conexoes/conexao.repository.js';
import { ContaRepository } from '../contas/conta.repository.js';
import { FaturaRepository } from '../contas/fatura.repository.js';
import { EnvelopeRepository } from '../envelopes/envelope.repository.js';
import { TransacaoRepository } from '../transacoes/transacao.repository.js';
import type { PrismaService } from './prisma.service.js';

const ESPACO = 'espaco-a';

interface Consulta {
  modelo: string;
  operacao: string;
  argumentos: { where?: unknown };
}

/** Prisma de mentira que guarda cada consulta e responde vazio. */
function criarPrismaEspiao(consultas: Consulta[]): PrismaService {
  const vazio = { findMany: [], findFirst: null, upsert: {} } as Record<string, unknown>;
  const modelo = (nome: string) =>
    new Proxy(
      {},
      {
        get: (_alvo, operacao: string) => async (argumentos: Consulta['argumentos']) => {
          consultas.push({ modelo: nome, operacao, argumentos });
          return vazio[operacao];
        },
      },
    );
  return new Proxy(
    {},
    {
      get: (_alvo, nome: string) =>
        nome === '$transaction' ? async (lista: unknown[]) => Promise.all(lista) : modelo(nome),
    },
  ) as PrismaService;
}

describe('Repositories, filtro por espaço (R1, ADR-06)', () => {
  let consultas: Consulta[];
  let prisma: PrismaService;

  beforeEach(() => {
    consultas = [];
    prisma = criarPrismaEspiao(consultas);
  });

  function ultimoWhere(): unknown {
    return consultas.at(-1)?.argumentos.where;
  }

  it('conexão por id filtra pelo id e pelo espaço', async () => {
    await new ConexaoRepository(prisma).buscarPorId(ESPACO, 'conexao-b');
    expect(ultimoWhere()).toEqual({ id: 'conexao-b', espacoId: ESPACO });
  });

  it('lista de conexões filtra pelo espaço', async () => {
    await new ConexaoRepository(prisma).listar(ESPACO);
    expect(ultimoWhere()).toEqual({ espacoId: ESPACO });
  });

  it('conta por id filtra pelo espaço da conexão', async () => {
    await new ContaRepository(prisma).buscarPorId(ESPACO, 'conta-b');
    expect(ultimoWhere()).toEqual({ id: 'conta-b', conexao: { espacoId: ESPACO } });
  });

  it('contas, faturas e transações filtram pela conexão', async () => {
    await new ContaRepository(prisma).listarEntradas(ESPACO);
    expect(ultimoWhere()).toEqual({ conexao: { espacoId: ESPACO } });
    await new FaturaRepository(prisma).listarEntradas(ESPACO);
    expect(ultimoWhere()).toEqual({ conta: { conexao: { espacoId: ESPACO } } });
    await new TransacaoRepository(prisma).listarEntradas(ESPACO);
    expect(ultimoWhere()).toEqual({ conta: { conexao: { espacoId: ESPACO } } });
  });

  it('recorrências e envelopes filtram pelo próprio espaco_id', async () => {
    await new RecorrenciaRepository(prisma).listarEntradas(ESPACO);
    expect(ultimoWhere()).toEqual({ espacoId: ESPACO });
    await new EnvelopeRepository(prisma).listarEntradas(ESPACO);
    expect(ultimoWhere()).toEqual({ espacoId: ESPACO });
  });

  it('alerta é gravado na chave composta com o espaço', async () => {
    await new AlertaRepository(prisma).gravarPorChave(ESPACO, [
      { tipo: 'FATURA', chave: 'FATURA:f1', mensagem: 'm' },
    ]);
    expect(ultimoWhere()).toEqual({ espacoId_chave: { espacoId: ESPACO, chave: 'FATURA:f1' } });
  });
});
