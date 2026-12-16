import type { ConexaoResposta, Plano, StatusConexao } from '@norte/domain';
import {
  ESPACO_IDS,
  INSTITUICAO_IDS,
  INSTITUICOES,
  REGRAS_CATEGORIZACAO,
  USUARIO_IDS,
  type DadosDaConexao,
  type TransacaoDemonstracao,
} from '@norte/fixtures';
import type { AlertaRepository } from '../alertas/alerta.repository.js';
import type { AlertaService } from '../alertas/alerta.service.js';
import type { CatalogoRepository } from '../catalogo/catalogo.repository.js';
import type { RecorrenciaRepository } from '../comprometido/recorrencia.repository.js';
import type { ContaRepository } from '../contas/conta.repository.js';
import type { FaturaRepository } from '../contas/fatura.repository.js';
import type { EspacoRepository } from '../espaco/espaco.repository.js';
import { FonteDadosService } from '../fonte-dados/fonte-dados.service.js';
import type {
  AuditoriaRepository,
  NovoRegistroAuditoria,
} from '../privacidade/auditoria.repository.js';
import type { ClienteBanco, TransacaoBanco } from '../prisma/transacao-banco.js';
import type { TransacaoRepository } from '../transacoes/transacao.repository.js';
import type { ConexaoRepository, NovaConexao } from './conexao.repository.js';
import { ConexaoService } from './conexao.service.js';

const ESPACO_A = ESPACO_IDS.camila;
const ESPACO_B = ESPACO_IDS.marcos;
const CAMILA = USUARIO_IDS.camila;
const OUTRO_MEMBRO = USUARIO_IDS.leticia;
const AGORA = new Date('2026-12-15T15:00:00.000Z');
const UM_ANO_DEPOIS = '2027-12-15T15:00:00.000Z';
const ONTEM = '2026-12-14T15:00:00.000Z';
/** Cliente de transação de mentira: os dublês conferem que as escritas o recebem. */
const TX = { transacao: 'aberta' } as unknown as ClienteBanco;

interface ConexaoGravada extends ConexaoResposta {
  espacoId: string;
}

interface Linha {
  id: string;
  conexaoId: string;
}

/**
 * Banco em memória com o contrato dos repositories que o `ConexaoService` usa. Cada escrita entra
 * no `registro`, para os testes conferirem a ordem e a transação.
 */
class BancoEmMemoria {
  readonly registro: string[] = [];
  readonly conexoes: ConexaoGravada[] = [];
  readonly contas: (Linha & { apelido: string })[] = [];
  readonly faturas: { id: string; contaId: string; vencimento: string }[] = [];
  readonly transacoes: TransacaoDemonstracao[] = [];
  readonly recorrencias: { contaId: string }[] = [];
  readonly alertas = new Set<string>();
  readonly auditoria: (NovoRegistroAuditoria & { espacoId: string })[] = [];
  readonly planos = new Map<string, Plano>([
    [ESPACO_A, 'NORTE_PLUS'],
    [ESPACO_B, 'FREE'],
  ]);
  recalculos: string[] = [];

  private anotar(evento: string, cliente?: ClienteBanco): void {
    this.registro.push(cliente === TX ? `tx:${evento}` : evento);
  }

  private daConexao<T extends { contaId: string }>(linhas: T[], conexaoId: string): T[] {
    const contas = new Set(this.contas.filter((c) => c.conexaoId === conexaoId).map((c) => c.id));
    return linhas.filter((linha) => contas.has(linha.contaId));
  }

  private remover<T>(linhas: T[], sair: (linha: T) => boolean): void {
    const ficam = linhas.filter((linha) => !sair(linha));
    linhas.splice(0, linhas.length, ...ficam);
  }

  private conexaoDoEspaco(espacoId: string, conexaoId: string): ConexaoGravada | undefined {
    return this.conexoes.find((c) => c.id === conexaoId && c.espacoId === espacoId);
  }

  adicionarConexao(
    espacoId: string,
    dados: Partial<ConexaoResposta> & { id: string; instituicaoId: string },
  ): ConexaoGravada {
    const instituicao = INSTITUICOES.find((item) => item.id === dados.instituicaoId);
    const conexao: ConexaoGravada = {
      espacoId,
      instituicao: instituicao?.nome ?? '',
      tipoInstituicao: instituicao?.tipo ?? 'BANCO',
      usuarioId: CAMILA,
      usuario: 'Camila Duarte',
      escopos: ['CONTAS', 'CARTOES'],
      status: 'ATIVA',
      consentidoEm: AGORA.toISOString(),
      expiraEm: UM_ANO_DEPOIS,
      ultimaSincEm: AGORA.toISOString(),
      ...dados,
    };
    this.conexoes.push(conexao);
    return conexao;
  }

  statusDe(conexaoId: string): StatusConexao | undefined {
    return this.conexoes.find((c) => c.id === conexaoId)?.status;
  }

  readonly conexaoRepository: Partial<ConexaoRepository> = {
    listar: async (espacoId) =>
      this.conexoes.filter((c) => c.espacoId === espacoId).map((c) => ({ ...c })),
    buscarPorId: async (espacoId, conexaoId) => {
      const conexao = this.conexaoDoEspaco(espacoId, conexaoId);
      return conexao ? { ...conexao } : null;
    },
    criarComDados: async (
      espacoId: string,
      nova: NovaConexao,
      dados: DadosDaConexao,
      cliente: ClienteBanco,
    ) => {
      this.anotar('conexao.criar', cliente);
      this.adicionarConexao(espacoId, {
        ...nova,
        escopos: [...nova.escopos],
        status: 'ATIVA',
        ultimaSincEm: nova.consentidoEm,
      });
      this.contas.push(...dados.contas);
      this.faturas.push(...dados.faturas);
      this.transacoes.push(...dados.transacoes);
      this.recorrencias.push(...dados.recorrencias);
    },
    gravarSincronizacao: async (espacoId, conexaoId, transacoes, instante, cliente) => {
      this.anotar('conexao.gravarSincronizacao', cliente);
      for (const transacao of transacoes) {
        const existe = this.transacoes.some(
          (t) => t.contaId === transacao.contaId && t.idExterno === transacao.idExterno,
        );
        if (!existe) {
          this.transacoes.push(transacao);
        }
      }
      const conexao = this.conexaoDoEspaco(espacoId, conexaoId);
      if (conexao) {
        conexao.ultimaSincEm = instante;
      }
    },
    marcarExpiradas: async (espacoId, conexaoIds) => {
      this.anotar('conexao.marcarExpiradas');
      for (const id of conexaoIds) {
        const conexao = this.conexaoDoEspaco(espacoId, id);
        if (conexao?.status === 'ATIVA') {
          conexao.status = 'EXPIRADA';
        }
      }
    },
    renovar: async (espacoId, conexaoId, expiraEm, cliente) => {
      this.anotar('conexao.renovar', cliente);
      const conexao = this.conexaoDoEspaco(espacoId, conexaoId);
      if (conexao) {
        Object.assign(conexao, { status: 'ATIVA', expiraEm });
      }
    },
    marcarRevogada: async (espacoId, conexaoId, cliente) => {
      this.anotar('conexao.marcarRevogada', cliente);
      const conexao = this.conexaoDoEspaco(espacoId, conexaoId);
      if (conexao) {
        conexao.status = 'REVOGADA';
      }
    },
    apagar: async (espacoId, conexaoId, cliente) => {
      this.anotar('conexao.apagar', cliente);
      this.remover(this.conexoes, (c) => c.id === conexaoId && c.espacoId === espacoId);
    },
  };

  readonly contaRepository: Partial<ContaRepository> = {
    listarDaConexao: async (_espacoId, conexaoId) =>
      this.contas.filter((c) => c.conexaoId === conexaoId),
    apagarDaConexao: async (_espacoId, conexaoId, cliente) => {
      this.anotar('conta.apagar', cliente);
      this.remover(this.contas, (c) => c.conexaoId === conexaoId);
    },
  };

  readonly faturaRepository: Partial<FaturaRepository> = {
    listarDaConexao: async (_espacoId, conexaoId) => this.daConexao(this.faturas, conexaoId),
    apagarDaConexao: async (_espacoId, conexaoId, cliente) => {
      this.anotar('fatura.apagar', cliente);
      const sair = new Set(this.daConexao(this.faturas, conexaoId));
      this.remover(this.faturas, (f) => sair.has(f));
    },
  };

  readonly transacaoRepository: Partial<TransacaoRepository> = {
    listarChavesExternasDaConexao: async (_espacoId, conexaoId) =>
      this.daConexao(this.transacoes, conexaoId),
    apagarDaConexao: async (_espacoId, conexaoId, cliente) => {
      this.anotar('transacao.apagar', cliente);
      const sair = new Set(this.daConexao(this.transacoes, conexaoId));
      this.remover(this.transacoes, (t) => sair.has(t));
    },
  };

  readonly recorrenciaRepository: Partial<RecorrenciaRepository> = {
    apagarDaConexao: async (_espacoId, conexaoId, cliente) => {
      this.anotar('recorrencia.apagar', cliente);
      const sair = new Set(this.daConexao(this.recorrencias, conexaoId));
      this.remover(this.recorrencias, (r) => sair.has(r));
    },
  };

  readonly alertaRepository: Partial<AlertaRepository> = {
    apagarPorChaves: async (_espacoId, chaves, cliente) => {
      this.anotar(`alerta.apagarPorChaves:${chaves.join(',')}`, cliente);
      for (const chave of chaves) {
        this.alertas.delete(chave);
      }
    },
  };

  readonly alertaService: Partial<AlertaService> = {
    recalcular: async (espacoId) => {
      this.anotar('alertas.recalcular');
      this.recalculos.push(espacoId);
      return [];
    },
  };

  readonly catalogoRepository: Partial<CatalogoRepository> = {
    buscarInstituicao: async (id) => INSTITUICOES.find((item) => item.id === id) ?? null,
    listarRegras: async () => [...REGRAS_CATEGORIZACAO],
  };

  readonly espacoRepository: Partial<EspacoRepository> = {
    obterPlano: async (espacoId) => this.planos.get(espacoId) ?? null,
  };

  readonly auditoriaRepository: Partial<AuditoriaRepository> = {
    registrar: async (espacoId, registro, cliente) => {
      this.anotar(`auditoria:${registro.acao}`, cliente);
      this.auditoria.push({ espacoId, ...registro });
    },
  };

  readonly transacaoBanco: Partial<TransacaoBanco> = {
    executar: async <T>(trabalho: (cliente: ClienteBanco) => Promise<T>): Promise<T> => {
      this.registro.push('transacao:inicio');
      const resultado = await trabalho(TX);
      this.registro.push('transacao:fim');
      return resultado;
    },
  };

  criarService(): ConexaoService {
    return new ConexaoService(
      this.conexaoRepository as ConexaoRepository,
      this.contaRepository as ContaRepository,
      this.faturaRepository as FaturaRepository,
      this.transacaoRepository as TransacaoRepository,
      this.recorrenciaRepository as RecorrenciaRepository,
      this.alertaRepository as AlertaRepository,
      this.alertaService as AlertaService,
      this.catalogoRepository as CatalogoRepository,
      this.espacoRepository as EspacoRepository,
      this.auditoriaRepository as AuditoriaRepository,
      new FonteDadosService(),
      this.transacaoBanco as TransacaoBanco,
    );
  }
}

let banco: BancoEmMemoria;
let service: ConexaoService;

beforeEach(() => {
  banco = new BancoEmMemoria();
  service = banco.criarService();
});

async function conectarSolarioDaCamila(): Promise<ConexaoResposta> {
  return service.criar(
    ESPACO_A,
    CAMILA,
    { instituicaoId: INSTITUICAO_IDS.solario, escopos: ['CARTOES', 'CONTAS'], prazoMeses: 12 },
    AGORA,
  );
}

describe('ConexaoService, isolamento por espaço (R1)', () => {
  beforeEach(() => {
    banco.adicionarConexao(ESPACO_A, { id: 'conexao-a', instituicaoId: INSTITUICAO_IDS.solario });
    banco.adicionarConexao(ESPACO_B, { id: 'conexao-b', instituicaoId: INSTITUICAO_IDS.solario });
  });

  it('devolve a conexão do próprio espaço', async () => {
    await expect(service.obter(ESPACO_A, 'conexao-a')).resolves.toMatchObject({
      id: 'conexao-a',
    });
  });

  it('responde 404 NAO_ENCONTRADO para conexão de outro espaço ou inexistente', async () => {
    for (const id of ['conexao-b', 'nao-existe']) {
      await expect(service.obter(ESPACO_A, id)).rejects.toMatchObject({
        codigo: 'NAO_ENCONTRADO',
      });
    }
  });

  it('responde 404 ao sincronizar, renovar e revogar conexão de outro espaço', async () => {
    const tentativas = [
      service.sincronizar(ESPACO_A, 'conexao-b', CAMILA, AGORA),
      service.renovar(ESPACO_A, 'conexao-b', CAMILA, 6, AGORA),
      service.revogar(ESPACO_A, 'conexao-b', CAMILA),
    ];
    for (const tentativa of tentativas) {
      await expect(tentativa).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
    }
    expect(banco.statusDe('conexao-b')).toBe('ATIVA');
  });

  it('a listagem não traz conexão de outro espaço', async () => {
    const lista = await service.listar(ESPACO_A, AGORA);
    expect(lista.map((conexao) => conexao.id)).toEqual(['conexao-a']);
  });
});

describe('POST /conexoes', () => {
  it('grava a conexão com a carga, escopos em ordem, expiração pelo prazo, auditoria e recálculo', async () => {
    const conexao = await conectarSolarioDaCamila();
    expect(conexao).toMatchObject({
      instituicao: 'Banco Solário',
      usuarioId: CAMILA,
      escopos: ['CONTAS', 'CARTOES'],
      status: 'ATIVA',
      consentidoEm: AGORA.toISOString(),
      expiraEm: UM_ANO_DEPOIS,
    });
    expect(banco.contas.map((conta) => conta.apelido).sort()).toEqual([
      'Cartão Solário',
      'Conta Solário',
      'Poupança Solário',
    ]);
    expect(banco.transacoes.every((t) => t.data <= '2026-12-15')).toBe(true);
    expect(banco.transacoes.every((t) => t.categoriaId !== null && !t.categoriaManual)).toBe(true);
    expect(banco.auditoria).toEqual([
      { espacoId: ESPACO_A, usuarioId: CAMILA, acao: 'CONEXAO_CRIADA', detalhe: 'Banco Solário' },
    ]);
    expect(banco.registro).toEqual([
      'transacao:inicio',
      'tx:conexao.criar',
      'tx:auditoria:CONEXAO_CRIADA',
      'transacao:fim',
      'alertas.recalcular',
    ]);
  });

  it('responde 404 para instituição inexistente', async () => {
    await expect(
      service.criar(
        ESPACO_A,
        CAMILA,
        { instituicaoId: 'nao-existe', escopos: ['CONTAS'], prazoMeses: 3 },
        AGORA,
      ),
    ).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
  });

  it('responde 409 quando o espaço já tem uma conexão ATIVA da instituição', async () => {
    await conectarSolarioDaCamila();
    await expect(conectarSolarioDaCamila()).rejects.toMatchObject({ codigo: 'CONFLITO' });
  });

  describe('R2: limite do plano Free', () => {
    beforeEach(() => {
      banco.adicionarConexao(ESPACO_B, { id: 'm1', instituicaoId: INSTITUICAO_IDS.solario });
      banco.adicionarConexao(ESPACO_B, { id: 'm2', instituicaoId: INSTITUICAO_IDS.trocado });
    });

    function conectarTerceira() {
      return service.criar(
        ESPACO_B,
        USUARIO_IDS.marcos,
        { instituicaoId: INSTITUICAO_IDS.timbira, escopos: ['CONTAS'], prazoMeses: 6 },
        AGORA,
      );
    }

    it('recusa a terceira conexao em espaco Free com 403 LIMITE_PLANO citando o Norte+', async () => {
      const erro = await conectarTerceira().catch((e: unknown) => e);
      expect(erro).toMatchObject({ codigo: 'LIMITE_PLANO' });
      expect((erro as Error).message).toContain('Norte+');
      expect(banco.registro).toEqual([]);
    });

    it('aceita a nova conexão quando uma das duas está EXPIRADA (exemplo do Marcos)', async () => {
      const trocado = banco.conexoes.find((c) => c.id === 'm2');
      if (trocado) {
        trocado.status = 'EXPIRADA';
      }
      await expect(conectarTerceira()).resolves.toMatchObject({ status: 'ATIVA' });
    });

    it('não conta conexão REVOGADA no limite', async () => {
      const trocado = banco.conexoes.find((c) => c.id === 'm2');
      if (trocado) {
        trocado.status = 'REVOGADA';
      }
      await expect(conectarTerceira()).resolves.toMatchObject({ status: 'ATIVA' });
    });

    it('não limita o espaço Norte+', async () => {
      banco.planos.set(ESPACO_B, 'NORTE_PLUS');
      await expect(conectarTerceira()).resolves.toMatchObject({ status: 'ATIVA' });
    });
  });
});

describe('passagem para EXPIRADA (R6)', () => {
  beforeEach(() => {
    banco.adicionarConexao(ESPACO_A, {
      id: 'vencida',
      instituicaoId: INSTITUICAO_IDS.solario,
      expiraEm: ONTEM,
    });
    banco.adicionarConexao(ESPACO_A, { id: 'em-dia', instituicaoId: INSTITUICAO_IDS.timbira });
  });

  it('a listagem grava como EXPIRADA a conexão ATIVA vencida e devolve o status novo', async () => {
    const lista = await service.listar(ESPACO_A, AGORA);
    expect(lista.find((c) => c.id === 'vencida')?.status).toBe('EXPIRADA');
    expect(lista.find((c) => c.id === 'em-dia')?.status).toBe('ATIVA');
    expect(banco.registro).toEqual(['conexao.marcarExpiradas']);
  });

  it('a sincronização grava como EXPIRADA e responde 409 CONFLITO', async () => {
    await expect(service.sincronizar(ESPACO_A, 'vencida', CAMILA, AGORA)).rejects.toMatchObject({
      codigo: 'CONFLITO',
    });
    expect(banco.statusDe('vencida')).toBe('EXPIRADA');
  });

  it('a sincronização de outra conexão também marca a vencida', async () => {
    await service.sincronizar(ESPACO_A, 'em-dia', CAMILA, AGORA);
    expect(banco.statusDe('vencida')).toBe('EXPIRADA');
  });

  it('marcarVencidas não regrava quando nada venceu', async () => {
    await expect(service.marcarVencidas(ESPACO_A, new Date(ONTEM))).resolves.toBe(0);
    expect(banco.registro).toEqual([]);
  });
});

describe('POST /conexoes/{id}/sincronizar', () => {
  it('responde 409 CONFLITO para conexão EXPIRADA e para REVOGADA', async () => {
    for (const status of ['EXPIRADA', 'REVOGADA'] as const) {
      banco.adicionarConexao(ESPACO_A, {
        id: status,
        instituicaoId: INSTITUICAO_IDS.solario,
        status,
      });
      await expect(service.sincronizar(ESPACO_A, status, CAMILA, AGORA)).rejects.toMatchObject({
        codigo: 'CONFLITO',
      });
    }
    expect(banco.auditoria).toEqual([]);
  });

  it('é idempotente: duas sincronizações seguidas não duplicam transações', async () => {
    const conexao = await conectarSolarioDaCamila();
    const depois = new Date('2026-12-25T15:00:00.000Z');
    await service.sincronizar(ESPACO_A, conexao.id, CAMILA, depois);
    const aposPrimeira = banco.transacoes.length;
    await service.sincronizar(ESPACO_A, conexao.id, CAMILA, depois);
    expect(banco.transacoes.length).toBe(aposPrimeira);
    const chaves = banco.transacoes.map((t) => `${t.contaId}:${t.idExterno}`);
    expect(new Set(chaves).size).toBe(chaves.length);
  });

  it('importa as transações que chegaram até hoje e atualiza ultima_sinc_em', async () => {
    const conexao = await conectarSolarioDaCamila();
    const antes = banco.transacoes.length;
    const depois = new Date('2026-12-25T15:00:00.000Z');
    const sincronizada = await service.sincronizar(ESPACO_A, conexao.id, CAMILA, depois);
    expect(banco.transacoes.length).toBeGreaterThan(antes);
    expect(sincronizada.ultimaSincEm).toBe(depois.toISOString());
  });

  it('preserva a categoria de transação com categoria_manual', async () => {
    const conexao = await conectarSolarioDaCamila();
    const manual = banco.transacoes[0];
    if (!manual) {
      throw new Error('a carga não trouxe transação');
    }
    manual.categoriaId = 'categoria-escolhida';
    manual.categoriaManual = true;
    await service.sincronizar(ESPACO_A, conexao.id, CAMILA, new Date('2026-12-25T15:00:00.000Z'));
    const depois = banco.transacoes.filter((t) => t.idExterno === manual.idExterno);
    expect(depois).toHaveLength(1);
    expect(depois[0]).toMatchObject({ categoriaId: 'categoria-escolhida', categoriaManual: true });
  });

  it('é permitida ao outro membro e grava CONEXAO_SINCRONIZADA dentro da transação', async () => {
    banco.adicionarConexao(ESPACO_A, { id: 'c1', instituicaoId: INSTITUICAO_IDS.solario });
    await service.sincronizar(ESPACO_A, 'c1', OUTRO_MEMBRO, AGORA);
    expect(banco.auditoria).toEqual([
      {
        espacoId: ESPACO_A,
        usuarioId: OUTRO_MEMBRO,
        acao: 'CONEXAO_SINCRONIZADA',
        detalhe: 'Banco Solário',
      },
    ]);
    expect(banco.registro).toEqual([
      'transacao:inicio',
      'tx:conexao.gravarSincronizacao',
      'tx:auditoria:CONEXAO_SINCRONIZADA',
      'transacao:fim',
      'alertas.recalcular',
    ]);
  });

  it('a sincronização do agendador não grava auditoria', async () => {
    banco.adicionarConexao(ESPACO_A, { id: 'c1', instituicaoId: INSTITUICAO_IDS.solario });
    await service.sincronizarSemAuditoria(ESPACO_A, 'c1', AGORA);
    expect(banco.auditoria).toEqual([]);
    expect(banco.registro).toContain('tx:conexao.gravarSincronizacao');
  });
});

describe('POST /conexoes/{id}/renovar (R4 e R6)', () => {
  it('leva expira_em para agora mais o prazo, volta a ATIVA e grava CONEXAO_RENOVADA', async () => {
    banco.adicionarConexao(ESPACO_A, {
      id: 'c1',
      instituicaoId: INSTITUICAO_IDS.solario,
      status: 'EXPIRADA',
      expiraEm: ONTEM,
    });
    const renovada = await service.renovar(ESPACO_A, 'c1', CAMILA, 6, AGORA);
    expect(renovada).toMatchObject({ status: 'ATIVA', expiraEm: '2027-06-15T15:00:00.000Z' });
    expect(banco.auditoria.map((r) => r.acao)).toEqual(['CONEXAO_RENOVADA']);
    expect(banco.recalculos).toEqual([ESPACO_A]);
  });

  it('responde 403 SEM_PERMISSAO para quem não consentiu', async () => {
    banco.adicionarConexao(ESPACO_A, { id: 'c1', instituicaoId: INSTITUICAO_IDS.solario });
    await expect(service.renovar(ESPACO_A, 'c1', OUTRO_MEMBRO, 6, AGORA)).rejects.toMatchObject({
      codigo: 'SEM_PERMISSAO',
    });
  });

  it('responde 409 CONFLITO para conexão REVOGADA', async () => {
    banco.adicionarConexao(ESPACO_A, {
      id: 'c1',
      instituicaoId: INSTITUICAO_IDS.solario,
      status: 'REVOGADA',
    });
    await expect(service.renovar(ESPACO_A, 'c1', CAMILA, 6, AGORA)).rejects.toMatchObject({
      codigo: 'CONFLITO',
    });
  });

  it('responde 409 CONFLITO para EXPIRADA quando há outra ATIVA da mesma instituição', async () => {
    banco.adicionarConexao(ESPACO_A, {
      id: 'velha',
      instituicaoId: INSTITUICAO_IDS.solario,
      status: 'EXPIRADA',
    });
    banco.adicionarConexao(ESPACO_A, { id: 'nova', instituicaoId: INSTITUICAO_IDS.solario });
    await expect(service.renovar(ESPACO_A, 'velha', CAMILA, 6, AGORA)).rejects.toMatchObject({
      codigo: 'CONFLITO',
    });
  });

  it('responde 403 LIMITE_PLANO ao renovar EXPIRADA em espaço Free com 2 ativas', async () => {
    const marcos = USUARIO_IDS.marcos;
    banco.adicionarConexao(ESPACO_B, {
      id: 'm1',
      instituicaoId: INSTITUICAO_IDS.solario,
      usuarioId: marcos,
    });
    banco.adicionarConexao(ESPACO_B, {
      id: 'm2',
      instituicaoId: INSTITUICAO_IDS.trocado,
      usuarioId: marcos,
    });
    banco.adicionarConexao(ESPACO_B, {
      id: 'm3',
      instituicaoId: INSTITUICAO_IDS.timbira,
      usuarioId: marcos,
      status: 'EXPIRADA',
    });
    await expect(service.renovar(ESPACO_B, 'm3', marcos, 3, AGORA)).rejects.toMatchObject({
      codigo: 'LIMITE_PLANO',
    });
    expect(banco.statusDe('m3')).toBe('EXPIRADA');
  });
});

describe('DELETE /conexoes/{id}: revogação (R4 e R5)', () => {
  async function prepararSolarioComAlertas(): Promise<ConexaoResposta> {
    const conexao = await conectarSolarioDaCamila();
    for (const fatura of banco.faturas) {
      banco.alertas.add(`FATURA:${fatura.id}`);
      banco.alertas.add(`VENCIMENTO:${fatura.id}`);
    }
    banco.alertas.add('ENVELOPE:envelope:2026-12:70');
    banco.alertas.add('FATURA:de-outra-conexao');
    banco.registro.length = 0;
    banco.auditoria.length = 0;
    banco.recalculos = [];
    return conexao;
  }

  it('responde 403 SEM_PERMISSAO para quem não consentiu e não apaga nada', async () => {
    const conexao = await prepararSolarioComAlertas();
    await expect(service.revogar(ESPACO_A, conexao.id, OUTRO_MEMBRO)).rejects.toMatchObject({
      codigo: 'SEM_PERMISSAO',
    });
    expect(banco.registro).toEqual([]);
    expect(banco.statusDe(conexao.id)).toBe('ATIVA');
  });

  it('responde 409 CONFLITO para conexão já revogada', async () => {
    banco.adicionarConexao(ESPACO_A, {
      id: 'c1',
      instituicaoId: INSTITUICAO_IDS.solario,
      status: 'REVOGADA',
    });
    await expect(service.revogar(ESPACO_A, 'c1', CAMILA)).rejects.toMatchObject({
      codigo: 'CONFLITO',
    });
  });

  it('executa os quatro passos na ordem, numa única transação, e recalcula depois', async () => {
    const conexao = await prepararSolarioComAlertas();
    const faturaIds = banco.faturas.map((fatura) => fatura.id);
    const chaves = faturaIds.flatMap((id) => [`FATURA:${id}`, `VENCIMENTO:${id}`]).join(',');
    await service.revogar(ESPACO_A, conexao.id, CAMILA);
    expect(banco.registro).toEqual([
      'transacao:inicio',
      'tx:conexao.marcarRevogada',
      'tx:transacao.apagar',
      'tx:recorrencia.apagar',
      'tx:fatura.apagar',
      'tx:conta.apagar',
      `tx:alerta.apagarPorChaves:${chaves}`,
      'tx:auditoria:CONEXAO_REVOGADA',
      'transacao:fim',
      'alertas.recalcular',
    ]);
  });

  it('mantém a conexão como REVOGADA e apaga contas, faturas, transações e recorrências', async () => {
    const conexao = await prepararSolarioComAlertas();
    await service.revogar(ESPACO_A, conexao.id, CAMILA);
    const lista = await service.listar(ESPACO_A, AGORA);
    expect(lista.find((c) => c.id === conexao.id)?.status).toBe('REVOGADA');
    expect(banco.contas).toEqual([]);
    expect(banco.faturas).toEqual([]);
    expect(banco.transacoes).toEqual([]);
    expect(banco.recorrencias).toEqual([]);
  });

  it('apaga só os alertas FATURA e VENCIMENTO das faturas apagadas, pela chave', async () => {
    const conexao = await prepararSolarioComAlertas();
    await service.revogar(ESPACO_A, conexao.id, CAMILA);
    expect([...banco.alertas].sort()).toEqual([
      'ENVELOPE:envelope:2026-12:70',
      'FATURA:de-outra-conexao',
    ]);
  });

  it('grava CONEXAO_REVOGADA com quem revogou e o nome da instituição', async () => {
    const conexao = await prepararSolarioComAlertas();
    await service.revogar(ESPACO_A, conexao.id, CAMILA);
    expect(banco.auditoria).toEqual([
      {
        espacoId: ESPACO_A,
        usuarioId: CAMILA,
        acao: 'CONEXAO_REVOGADA',
        detalhe: 'Banco Solário',
      },
    ]);
    expect(banco.recalculos).toEqual([ESPACO_A]);
  });

  it('a conexão revogada deixa de sincronizar', async () => {
    const conexao = await prepararSolarioComAlertas();
    await service.revogar(ESPACO_A, conexao.id, CAMILA);
    await expect(service.sincronizar(ESPACO_A, conexao.id, CAMILA, AGORA)).rejects.toMatchObject({
      codigo: 'CONFLITO',
    });
  });

  it('excluirPorInteiroNaTransacao (R15) apaga a conexão e os dados, sem auditoria', async () => {
    const conexao = await prepararSolarioComAlertas();
    await service.excluirPorInteiroNaTransacao(ESPACO_A, conexao.id, TX);
    expect(banco.conexoes).toEqual([]);
    expect(banco.contas).toEqual([]);
    expect(banco.auditoria).toEqual([]);
    expect(banco.registro.at(-1)).toBe('tx:conexao.apagar');
  });
});
