import { describe, expect, it } from 'vitest';
import {
  avaliarNovaConexao,
  avaliarRenovacao,
  avaliarRevogacao,
  avaliarSincronizacao,
  calcularExpiracaoConexao,
  DIAS_AVISO_EXPIRACAO,
  lerEscopos,
  listarTiposContaPermitidos,
  normalizarEscopos,
  serializarEscopos,
  TIPOS_CONTA_POR_ESCOPO,
  validarEscopos,
  validarPrazoMeses,
  verificarAvisoExpiracao,
  verificarConexaoVencida,
} from './conexoes.js';
import { converterInstanteEmData } from './datas.js';

describe('escopos', () => {
  it('["CARTOES","CONTAS"] e gravado como CONTAS,CARTOES', () => {
    expect(serializarEscopos(['CARTOES', 'CONTAS'])).toBe('CONTAS,CARTOES');
  });

  it('normaliza na ordem CONTAS,CARTOES,INVESTIMENTOS e sem repeticao', () => {
    expect(normalizarEscopos(['INVESTIMENTOS', 'CONTAS', 'INVESTIMENTOS'])).toEqual([
      'CONTAS',
      'INVESTIMENTOS',
    ]);
  });

  it('le o texto gravado como lista', () => {
    expect(lerEscopos('CONTAS,CARTOES')).toEqual(['CONTAS', 'CARTOES']);
  });

  it('CONTAS importa corrente e poupanca, CARTOES importa cartao e INVESTIMENTOS importa investimento', () => {
    expect(TIPOS_CONTA_POR_ESCOPO.CONTAS).toEqual(['CORRENTE', 'POUPANCA']);
    expect(listarTiposContaPermitidos(['INVESTIMENTOS', 'CARTOES'])).toEqual([
      'CARTAO',
      'INVESTIMENTO',
    ]);
  });

  it('exige ao menos um escopo valido', () => {
    expect(validarEscopos(['CONTAS'])).toEqual([]);
    expect(validarEscopos([])).toHaveLength(1);
    expect(validarEscopos(['CONTAS', 'PIX'])).toHaveLength(1);
  });

  it('prazo so aceita 3, 6 ou 12 meses', () => {
    expect([3, 6, 12].every(validarPrazoMeses)).toBe(true);
    expect(validarPrazoMeses(1)).toBe(false);
    expect(validarPrazoMeses(24)).toBe(false);
  });
});

describe('R6: expiracao', () => {
  it('renovar em 2026-12-15 com 6 meses leva expira_em a 2027-06-15', () => {
    expect(converterInstanteEmData(calcularExpiracaoConexao('2026-12-15T13:00:00.000Z', 6))).toBe(
      '2027-06-15',
    );
  });

  it('conexao ATIVA com expira_em no passado esta vencida', () => {
    expect(
      verificarConexaoVencida(
        { status: 'ATIVA', expiraEm: '2026-12-15T10:00:00.000Z' },
        '2026-12-15T10:00:01.000Z',
      ),
    ).toBe(true);
  });

  it('conexao ATIVA ainda dentro do prazo nao esta vencida', () => {
    expect(
      verificarConexaoVencida(
        { status: 'ATIVA', expiraEm: '2026-12-15T10:00:00.000Z' },
        '2026-12-15T09:59:59.000Z',
      ),
    ).toBe(false);
  });

  it('conexao REVOGADA nunca passa para EXPIRADA', () => {
    expect(
      verificarConexaoVencida(
        { status: 'REVOGADA', expiraEm: '2026-01-01T00:00:00.000Z' },
        '2026-12-15T10:00:00.000Z',
      ),
    ).toBe(false);
  });

  it('avisa quando faltam 15 dias para expirar', () => {
    expect(DIAS_AVISO_EXPIRACAO).toBe(15);
    expect(
      verificarAvisoExpiracao(
        { status: 'ATIVA', expiraEm: '2026-12-30T15:00:00.000Z' },
        '2026-12-15',
      ),
    ).toBe(true);
  });

  it('nao avisa quando faltam 16 dias', () => {
    expect(
      verificarAvisoExpiracao(
        { status: 'ATIVA', expiraEm: '2026-12-31T15:00:00.000Z' },
        '2026-12-15',
      ),
    ).toBe(false);
  });

  it('Marcos: a Carteira Trocado expira em hoje + 5 e mostra o aviso', () => {
    expect(
      verificarAvisoExpiracao(
        { status: 'ATIVA', expiraEm: '2026-12-20T15:00:00.000Z' },
        '2026-12-15',
      ),
    ).toBe(true);
  });

  it('conexao EXPIRADA ou REVOGADA nao mostra o aviso de expiracao', () => {
    expect(
      verificarAvisoExpiracao(
        { status: 'EXPIRADA', expiraEm: '2026-12-10T15:00:00.000Z' },
        '2026-12-15',
      ),
    ).toBe(false);
  });
});

describe('POST /conexoes', () => {
  const base = { plano: 'FREE' as const, instituicaoId: 'tro', instituicaoAtiva: true };

  it('R2: Marcos com 2 ativas recebe LIMITE_PLANO', () => {
    const recusa = avaliarNovaConexao({
      ...base,
      instituicaoId: 'cum',
      conexoes: [
        { instituicaoId: 'sol', status: 'ATIVA' },
        { instituicaoId: 'tro', status: 'ATIVA' },
      ],
    });
    expect(recusa?.codigo).toBe('LIMITE_PLANO');
  });

  it('R2: com uma das duas EXPIRADA a nova conexao e aceita', () => {
    expect(
      avaliarNovaConexao({
        ...base,
        instituicaoId: 'cum',
        conexoes: [
          { instituicaoId: 'sol', status: 'ATIVA' },
          { instituicaoId: 'tro', status: 'EXPIRADA' },
        ],
      }),
    ).toBeNull();
  });

  it('conectar de novo a mesma instituicao responde CONFLITO', () => {
    expect(
      avaliarNovaConexao({
        ...base,
        plano: 'NORTE_PLUS',
        conexoes: [{ instituicaoId: 'tro', status: 'ATIVA' }],
      })?.codigo,
    ).toBe('CONFLITO');
  });

  it('instituicao com ativa falso responde CONFLITO', () => {
    expect(avaliarNovaConexao({ ...base, instituicaoAtiva: false, conexoes: [] })?.codigo).toBe(
      'CONFLITO',
    );
  });

  it('reconectar uma instituicao cuja conexao foi revogada e aceito', () => {
    expect(
      avaliarNovaConexao({ ...base, conexoes: [{ instituicaoId: 'tro', status: 'REVOGADA' }] }),
    ).toBeNull();
  });
});

describe('R6: POST /conexoes/{id}/renovar', () => {
  const conexao = {
    id: 'c1',
    instituicaoId: 'sol',
    usuarioId: 'rodrigo',
    status: 'ATIVA' as const,
  };

  it('quem nao consentiu recebe SEM_PERMISSAO', () => {
    expect(
      avaliarRenovacao({
        conexao,
        solicitanteId: 'leticia',
        plano: 'NORTE_PLUS',
        conexoes: [conexao],
      })?.codigo,
    ).toBe('SEM_PERMISSAO');
  });

  it('conexao REVOGADA responde CONFLITO', () => {
    const revogada = { ...conexao, status: 'REVOGADA' as const };
    expect(
      avaliarRenovacao({
        conexao: revogada,
        solicitanteId: 'rodrigo',
        plano: 'NORTE_PLUS',
        conexoes: [revogada],
      })?.codigo,
    ).toBe('CONFLITO');
  });

  it('conexao EXPIRADA em espaco Free com 2 ativas responde LIMITE_PLANO', () => {
    const expirada = { ...conexao, status: 'EXPIRADA' as const };
    const conexoes = [
      expirada,
      { id: 'c2', instituicaoId: 'tim', status: 'ATIVA' as const },
      { id: 'c3', instituicaoId: 'tro', status: 'ATIVA' as const },
    ];
    expect(
      avaliarRenovacao({ conexao: expirada, solicitanteId: 'rodrigo', plano: 'FREE', conexoes })
        ?.codigo,
    ).toBe('LIMITE_PLANO');
  });

  it('conexao EXPIRADA com outra ATIVA da mesma instituicao responde CONFLITO', () => {
    const expirada = { ...conexao, status: 'EXPIRADA' as const };
    const conexoes = [expirada, { id: 'c2', instituicaoId: 'sol', status: 'ATIVA' as const }];
    expect(
      avaliarRenovacao({
        conexao: expirada,
        solicitanteId: 'rodrigo',
        plano: 'NORTE_PLUS',
        conexoes,
      })?.codigo,
    ).toBe('CONFLITO');
  });

  it('conexao ATIVA ou EXPIRADA nos demais casos pode ser renovada', () => {
    const expirada = { ...conexao, status: 'EXPIRADA' as const };
    expect(
      avaliarRenovacao({ conexao, solicitanteId: 'rodrigo', plano: 'FREE', conexoes: [conexao] }),
    ).toBeNull();
    expect(
      avaliarRenovacao({
        conexao: expirada,
        solicitanteId: 'rodrigo',
        plano: 'FREE',
        conexoes: [expirada],
      }),
    ).toBeNull();
  });
});

describe('sincronizar e revogar', () => {
  it('so conexao ATIVA sincroniza; EXPIRADA e REVOGADA respondem CONFLITO', () => {
    expect(avaliarSincronizacao({ status: 'ATIVA' })).toBeNull();
    expect(avaliarSincronizacao({ status: 'EXPIRADA' })?.codigo).toBe('CONFLITO');
    expect(avaliarSincronizacao({ status: 'REVOGADA' })?.codigo).toBe('CONFLITO');
  });

  it('R4: so quem consentiu revoga', () => {
    expect(
      avaliarRevogacao({
        conexao: { usuarioId: 'leticia', status: 'ATIVA' },
        solicitanteId: 'leticia',
      }),
    ).toBeNull();
    expect(
      avaliarRevogacao({
        conexao: { usuarioId: 'leticia', status: 'ATIVA' },
        solicitanteId: 'rodrigo',
      })?.codigo,
    ).toBe('SEM_PERMISSAO');
  });

  it('revogar conexao ja revogada responde CONFLITO', () => {
    expect(
      avaliarRevogacao({
        conexao: { usuarioId: 'leticia', status: 'REVOGADA' },
        solicitanteId: 'leticia',
      })?.codigo,
    ).toBe('CONFLITO');
  });
});
