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
  it('transações, alertas e envelopes por id filtram pelo espaço', async () => {
    await new TransacaoRepository(prisma).buscarPorId(ESPACO, 't-b');
    expect(ultimoWhere()).toEqual({ id: 't-b', conta: { conexao: { espacoId: ESPACO } } });
    await new TransacaoRepository(prisma).reclassificar(ESPACO, 't-b', 'lazer');
    expect(ultimoWhere()).toEqual({ id: 't-b', conta: { conexao: { espacoId: ESPACO } } });
    await new AlertaRepository(prisma).buscarPorId(ESPACO, 'a-b');
    expect(ultimoWhere()).toEqual({ id: 'a-b', espacoId: ESPACO });
    await new AlertaRepository(prisma).marcarLido(ESPACO, 'a-b', true);
    expect(ultimoWhere()).toEqual({ id: 'a-b', espacoId: ESPACO });
    await new EnvelopeRepository(prisma).buscarPorId(ESPACO, 'e-b');
    expect(ultimoWhere()).toEqual({ id: 'e-b', espacoId: ESPACO });
    await new EnvelopeRepository(prisma).alterarLimite(ESPACO, 'e-b', 100);
    expect(ultimoWhere()).toEqual({ id: 'e-b', espacoId: ESPACO });
  });

  it('as remoções da revogação filtram pela conexão e pelo espaço', async () => {
    const daConexao = { conta: { conexaoId: 'c1', conexao: { espacoId: ESPACO } } };
    await new TransacaoRepository(prisma).apagarDaConexao(ESPACO, 'c1', prisma);
    expect(ultimoWhere()).toEqual(daConexao);
    await new FaturaRepository(prisma).apagarDaConexao(ESPACO, 'c1', prisma);
    expect(ultimoWhere()).toEqual(daConexao);
    await new RecorrenciaRepository(prisma).apagarDaConexao(ESPACO, 'c1', prisma);
    expect(ultimoWhere()).toEqual({ espacoId: ESPACO, conta: { conexaoId: 'c1' } });
    await new ContaRepository(prisma).apagarDaConexao(ESPACO, 'c1', prisma);
    expect(ultimoWhere()).toEqual({ conexaoId: 'c1', conexao: { espacoId: ESPACO } });
    await new AlertaRepository(prisma).apagarPorChaves(ESPACO, ['FATURA:f1'], prisma);
    expect(ultimoWhere()).toEqual({ espacoId: ESPACO, chave: { in: ['FATURA:f1'] } });
  });

  it('a sincronização faz upsert por (conta_id, id_externo) sem alterar a transação existente', async () => {
    await new ConexaoRepository(prisma).gravarSincronizacao(
      ESPACO,
      'c1',
      [
        {
          id: 't1',
          contaId: 'conta-1',
          categoriaId: 'mercado',
          faturaId: null,
          data: '2026-12-20',
          descricao: 'Mercado',
          valorCentavos: 1000,
          tipo: 'SAIDA',
          parcelaAtual: null,
          parcelasTotal: null,
          compraId: null,
          idExterno: 'ext-1',
          categoriaManual: false,
        },
      ],
      '2026-12-20T12:00:00.000Z',
      prisma,
    );
    const upsert = consultas.find((consulta) => consulta.operacao === 'upsert');
    expect(upsert?.argumentos).toMatchObject({
      where: { contaId_idExterno: { contaId: 'conta-1', idExterno: 'ext-1' } },
      update: {},
    });
    expect(ultimoWhere()).toEqual({ id: 'c1', espacoId: ESPACO });
  });
});
