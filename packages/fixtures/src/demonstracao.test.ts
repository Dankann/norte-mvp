import {
  avaliarNovaConexao,
  calcularAlertas,
  calcularComprometido,
  calcularDiasAteExpirar,
  calcularDiferencaEmDias,
  calcularResumo,
  montarEnvelopeResposta,
  obterMes,
  projetarParcelasFuturas,
  verificarAvisoExpiracao,
  type Data,
  type EstadoAlertas,
} from '@norte/domain';
import { describe, expect, it } from 'vitest';
import { INSTITUICAO_IDS, REGRAS_CATEGORIZACAO } from './catalogo.js';
import {
  extrairEstadoFinanceiro,
  montarDadosDaConexao,
  montarEstadoDeDemonstracao,
  montarTransacoesDaSincronizacao,
} from './demonstracao.js';
import { obterCargaDaInstituicao } from './resolver-datas.js';
import {
  DIAS_DE_BORDA,
  criarGeradorDeIds,
  listarDiasDe2027e2028,
  obterEstadoDoDia,
  obterInstanteDoDia,
} from './testes/apoio.js';
import { ENVELOPE_IDS, ESPACO_IDS, USUARIO_IDS } from './usuarios.js';

const DIAS_DO_ANO = listarDiasDe2027e2028();

interface ValoresDoEspaco {
  saldoConsolidadoCentavos: number;
  porInstituicao: { nome: string; saldoCentavos: number }[];
  porTipo: { tipo: string; saldoCentavos: number }[];
  cartoes: { apelido: string; faturaAbertaCentavos: number; limiteCentavos: number | null }[];
  comprometido: {
    totalCentavos: number;
    faturas: string[];
    parcelas: string[];
    recorrencias: string[];
  };
  livreParaGastarCentavos: number;
  envelopes: { categoria: string; consumoCentavos: number; percentual: number }[];
  alertas: string[];
}

/** Troca os ids das chaves de alerta pelo que eles apontam, para comparar entre dias. */
function descreverAlerta(chave: string, financeiro: EstadoAlertas, hoje: Data): string {
  const [tipo, id, mes, faixa] = chave.split(':');
  if (tipo === 'ENVELOPE') {
    const envelope = financeiro.envelopes.find((item) => item.id === id);
    const mesCorreto = mes === obterMes(hoje) ? '' : ` no mês ${mes}`;
    return `ENVELOPE ${envelope?.categoria ?? id} ${faixa}${mesCorreto}`;
  }
  const fatura = financeiro.faturas.find((item) => item.id === id);
  return `${tipo} ${fatura?.apelidoConta ?? id} ${fatura?.status ?? ''}`;
}

function calcularValoresDoEspaco(hoje: Data, espacoId: string): ValoresDoEspaco {
  const estado = obterEstadoDoDia(hoje);
  const financeiro = extrairEstadoFinanceiro(estado, espacoId);
  const conexoes = estado.conexoes.filter((conexao) => conexao.espacoId === espacoId);
  const resumo = calcularResumo(financeiro, conexoes, hoje);
  const comprometido = calcularComprometido(financeiro, hoje);
  const valor = (item: { descricao: string; valorCentavos: number }) =>
    `${item.descricao}: ${item.valorCentavos}`;

  return {
    saldoConsolidadoCentavos: resumo.saldoConsolidadoCentavos,
    porInstituicao: resumo.porInstituicao.map(({ nome, saldoCentavos }) => ({
      nome,
      saldoCentavos,
    })),
    porTipo: resumo.porTipo,
    cartoes: resumo.cartoes.map(({ apelido, faturaAbertaCentavos, limiteCentavos }) => ({
      apelido,
      faturaAbertaCentavos,
      limiteCentavos,
    })),
    comprometido: {
      totalCentavos: resumo.comprometido30Centavos,
      faturas: comprometido.faturas.map(valor),
      parcelas: comprometido.parcelas.map(valor),
      recorrencias: comprometido.recorrencias.map(valor).sort(),
    },
    livreParaGastarCentavos: resumo.livreParaGastarCentavos,
    envelopes: financeiro.envelopes.map((envelope) => {
      const resposta = montarEnvelopeResposta(envelope, financeiro.transacoes);
      return {
        categoria: resposta.categoria,
        consumoCentavos: resposta.consumoCentavos,
        percentual: resposta.percentual,
      };
    }),
    alertas: calcularAlertas(financeiro, hoje)
      .map((alerta) => descreverAlerta(alerta.chave, financeiro, hoje))
      .sort(),
  };
}

/** Dias de hoje até cada parcela projetada de uma compra, pela descrição da transação. */
function listarDiasAteParcelas(hoje: Data, espacoId: string, descricao: string): number[] {
  const financeiro = extrairEstadoFinanceiro(obterEstadoDoDia(hoje), espacoId);
  return projetarParcelasFuturas(financeiro.transacoes)
    .filter((parcela) => parcela.descricao === descricao)
    .map((parcela) => calcularDiferencaEmDias(hoje, parcela.data))
    .sort((a, b) => a - b);
}

function conferirProximasParcelas(
  espacoId: string,
  descricao: string,
  faixa: [number, number],
  dias: readonly Data[],
): void {
  for (const hoje of dias) {
    const [proxima, seguinte] = listarDiasAteParcelas(hoje, espacoId, descricao);
    expect(proxima, `${descricao} em ${hoje}`).toBeGreaterThanOrEqual(faixa[0]);
    expect(proxima, `${descricao} em ${hoje}`).toBeLessThanOrEqual(faixa[1]);
    expect(seguinte, `${descricao} em ${hoje}`).toBeGreaterThan(38);
  }
}

const VALORES_CAMILA: ValoresDoEspaco = {
  saldoConsolidadoCentavos: 3625000,
  porInstituicao: [
    { nome: 'Banco Solário', saldoCentavos: 1030000 },
    { nome: 'Banco Timbira', saldoCentavos: 65000 },
    { nome: 'Corretora Cumeeira', saldoCentavos: 2530000 },
  ],
  porTipo: [
    { tipo: 'CORRENTE', saldoCentavos: 295000 },
    { tipo: 'POUPANCA', saldoCentavos: 800000 },
    { tipo: 'INVESTIMENTO', saldoCentavos: 2530000 },
  ],
  cartoes: [
    { apelido: 'Cartão Solário', faturaAbertaCentavos: 184000, limiteCentavos: 800000 },
    { apelido: 'Cartão Timbira', faturaAbertaCentavos: 96000, limiteCentavos: 500000 },
  ],
  comprometido: {
    totalCentavos: 170150,
    faturas: ['Fatura do Cartão Timbira: 96000'],
    parcelas: ['Geladeira (3/6): 18990', 'Notebook (5/10): 35000'],
    recorrencias: [
      'Academia Vigor: 12990',
      'Batuque Música: 2190',
      'Cinelume Streaming: 3990',
      'Guarda Nuvem: 990',
    ],
  },
  livreParaGastarCentavos: 124850,
  envelopes: [{ categoria: 'Alimentação', consumoCentavos: 73600, percentual: 92 }],
  alertas: ['ENVELOPE Alimentação 70', 'ENVELOPE Alimentação 90', 'FATURA Cartão Solário ABERTA'],
};

const VALORES_RODRIGO: ValoresDoEspaco = {
  saldoConsolidadoCentavos: 1087000,
  porInstituicao: [
    { nome: 'Banco Solário', saldoCentavos: 745000 },
    { nome: 'Banco Timbira', saldoCentavos: 310000 },
    { nome: 'Carteira Trocado', saldoCentavos: 32000 },
  ],
  porTipo: [
    { tipo: 'CORRENTE', saldoCentavos: 587000 },
    { tipo: 'POUPANCA', saldoCentavos: 500000 },
  ],
  cartoes: [{ apelido: 'Cartão Timbira', faturaAbertaCentavos: 43000, limiteCentavos: 600000 }],
  comprometido: {
    totalCentavos: 163520,
    faturas: ['Fatura do Cartão Timbira: 127540'],
    parcelas: ['Sofá (2/3): 21000'],
    recorrencias: ['Cinelume Streaming: 3990', 'Fibralar Internet: 10990'],
  },
  livreParaGastarCentavos: 423480,
  envelopes: [{ categoria: 'Mercado', consumoCentavos: 131460, percentual: 109 }],
  alertas: [
    'ENVELOPE Mercado 100',
    'ENVELOPE Mercado 70',
    'ENVELOPE Mercado 90',
    'VENCIMENTO Cartão Timbira FECHADA',
  ],
};

const VALORES_MARCOS: ValoresDoEspaco = {
  saldoConsolidadoCentavos: 143030,
  porInstituicao: [
    { nome: 'Banco Solário', saldoCentavos: 125000 },
    { nome: 'Carteira Trocado', saldoCentavos: 18030 },
  ],
  porTipo: [{ tipo: 'CORRENTE', saldoCentavos: 143030 }],
  cartoes: [{ apelido: 'Cartão Solário', faturaAbertaCentavos: 148990, limiteCentavos: 300000 }],
  comprometido: {
    totalCentavos: 200010,
    faturas: ['Fatura do Cartão Solário: 148990'],
    parcelas: ['Celular (4/6): 29040'],
    recorrencias: ['Academia Vigor: 11990', 'Fibralar Internet: 9990'],
  },
  livreParaGastarCentavos: -56980,
  envelopes: [],
  alertas: ['FATURA Cartão Solário ABERTA'],
};

describe('Camila: espaco individual Norte+', () => {
  it('confere em 2026-12-15 as datas da tabela da R8 e os valores esperados', () => {
    const financeiro = extrairEstadoFinanceiro(obterEstadoDoDia('2026-12-15'), ESPACO_IDS.camila);
    const vencimentos = Object.fromEntries(
      financeiro.faturas.map((fatura) => [fatura.apelidoConta, fatura.vencimento]),
    );
    expect(vencimentos).toEqual({ 'Cartão Solário': '2027-01-19', 'Cartão Timbira': '2026-12-27' });
    const notebook = financeiro.transacoes.find(
      (transacao) => transacao.descricao === 'Notebook' && transacao.parcelaAtual === 4,
    );
    expect(notebook?.data).toBe('2026-11-30');
    expect(
      projetarParcelasFuturas(financeiro.transacoes)
        .filter((parcela) => parcela.descricao === 'Notebook')
        .slice(0, 2)
        .map((parcela) => parcela.data),
    ).toEqual(['2026-12-30', '2027-01-30']);
    expect(
      financeiro.recorrencias.map((recorrencia) => [
        recorrencia.descricao,
        recorrencia.diaPrevisto,
      ]),
    ).toEqual([
      ['Cinelume Streaming', 20],
      ['Batuque Música', 26],
      ['Academia Vigor', 2],
      ['Guarda Nuvem', 9],
    ]);
    expect(calcularValoresDoEspaco('2026-12-15', ESPACO_IDS.camila)).toEqual(VALORES_CAMILA);
  });

  it('tem tres conexoes ativas, todas consentidas por ela', () => {
    const conexoes = obterEstadoDoDia('2027-06-15').conexoes.filter(
      (conexao) => conexao.espacoId === ESPACO_IDS.camila,
    );
    expect(conexoes.map((conexao) => [conexao.instituicaoId, conexao.escopos])).toEqual([
      [INSTITUICAO_IDS.solario, ['CONTAS', 'CARTOES']],
      [INSTITUICAO_IDS.timbira, ['CONTAS', 'CARTOES']],
      [INSTITUICAO_IDS.cumeeira, ['INVESTIMENTOS']],
    ]);
    expect(conexoes.every((conexao) => conexao.status === 'ATIVA')).toBe(true);
    expect(conexoes.every((conexao) => conexao.usuarioId === USUARIO_IDS.camila)).toBe(true);
  });

  it('mantem os valores esperados no dia 1, no ultimo dia do mes e na virada de ano', () => {
    for (const hoje of DIAS_DE_BORDA) {
      expect(calcularValoresDoEspaco(hoje, ESPACO_IDS.camila), hoje).toEqual(VALORES_CAMILA);
    }
  });

  it('mantem os valores esperados em todos os dias de 2027 e de 2028', () => {
    for (const hoje of DIAS_DO_ANO) {
      expect(calcularValoresDoEspaco(hoje, ESPACO_IDS.camila), hoje).toEqual(VALORES_CAMILA);
    }
  });

  it('projeta a proxima parcela do Notebook entre hoje + 13 e hoje + 16 e a seguinte fora da janela', () => {
    conferirProximasParcelas(
      ESPACO_IDS.camila,
      'Notebook',
      [13, 16],
      [...DIAS_DE_BORDA, ...DIAS_DO_ANO],
    );
  });

  it('projeta a proxima parcela da Geladeira entre hoje + 8 e hoje + 11 e a seguinte fora da janela', () => {
    conferirProximasParcelas(
      ESPACO_IDS.camila,
      'Geladeira',
      [8, 11],
      [...DIAS_DE_BORDA, ...DIAS_DO_ANO],
    );
  });
});

describe('Rodrigo e Leticia: espaco compartilhado Norte+', () => {
  it('confere em 2026-12-15 o vencimento da fatura fechada e os valores esperados', () => {
    const financeiro = extrairEstadoFinanceiro(obterEstadoDoDia('2026-12-15'), ESPACO_IDS.rodrigo);
    expect(
      financeiro.faturas.map((fatura) => [
        fatura.status,
        fatura.vencimento,
        fatura.valorParcialCentavos,
      ]),
    ).toEqual([
      ['FECHADA', '2026-12-17', 127540],
      ['ABERTA', '2027-01-16', 43000],
    ]);
    const vencimento = calcularAlertas(financeiro, '2026-12-15').find(
      (alerta) => alerta.tipo === 'VENCIMENTO',
    );
    expect(vencimento?.mensagem).toBe(
      'A fatura do Cartão Timbira, de R$ 1.275,40, vence em 2 dias.',
    );
    expect(calcularValoresDoEspaco('2026-12-15', ESPACO_IDS.rodrigo)).toEqual(VALORES_RODRIGO);
  });

  it('tem tres conexoes ativas: Timbira consentida por Rodrigo, Solario e Trocado por Leticia', () => {
    const conexoes = obterEstadoDoDia('2027-06-15').conexoes.filter(
      (conexao) => conexao.espacoId === ESPACO_IDS.rodrigo,
    );
    expect(
      conexoes.map((conexao) => [conexao.instituicaoId, conexao.usuarioId, conexao.escopos]),
    ).toEqual([
      [INSTITUICAO_IDS.solario, USUARIO_IDS.leticia, ['CONTAS']],
      [INSTITUICAO_IDS.timbira, USUARIO_IDS.rodrigo, ['CONTAS', 'CARTOES']],
      [INSTITUICAO_IDS.trocado, USUARIO_IDS.leticia, ['CONTAS']],
    ]);
    expect(conexoes.every((conexao) => conexao.status === 'ATIVA')).toBe(true);
  });

  it('mantem os valores esperados no dia 1, no ultimo dia do mes e na virada de ano', () => {
    for (const hoje of DIAS_DE_BORDA) {
      expect(calcularValoresDoEspaco(hoje, ESPACO_IDS.rodrigo), hoje).toEqual(VALORES_RODRIGO);
    }
  });

  it('mantem os valores esperados em todos os dias de 2027 e de 2028', () => {
    for (const hoje of DIAS_DO_ANO) {
      expect(calcularValoresDoEspaco(hoje, ESPACO_IDS.rodrigo), hoje).toEqual(VALORES_RODRIGO);
    }
  });

  it('projeta a parcela 2 do Sofa entre hoje + 13 e hoje + 16 e a 3 fora da janela', () => {
    conferirProximasParcelas(
      ESPACO_IDS.rodrigo,
      'Sofá',
      [13, 16],
      [...DIAS_DE_BORDA, ...DIAS_DO_ANO],
    );
  });
});

describe('Marcos: espaco individual Free', () => {
  it('confere em 2026-12-15 os valores esperados', () => {
    expect(calcularValoresDoEspaco('2026-12-15', ESPACO_IDS.marcos)).toEqual(VALORES_MARCOS);
  });

  it('mantem os valores esperados no dia 1, no ultimo dia do mes e na virada de ano', () => {
    for (const hoje of DIAS_DE_BORDA) {
      expect(calcularValoresDoEspaco(hoje, ESPACO_IDS.marcos), hoje).toEqual(VALORES_MARCOS);
    }
  });

  it('mantem os valores esperados em todos os dias de 2027 e de 2028', () => {
    for (const hoje of DIAS_DO_ANO) {
      expect(calcularValoresDoEspaco(hoje, ESPACO_IDS.marcos), hoje).toEqual(VALORES_MARCOS);
    }
  });

  it('projeta a parcela 4 do Celular entre hoje + 13 e hoje + 16 e a 5 fora da janela', () => {
    conferirProximasParcelas(
      ESPACO_IDS.marcos,
      'Celular',
      [13, 16],
      [...DIAS_DE_BORDA, ...DIAS_DO_ANO],
    );
  });

  it('a Carteira Trocado expira em hoje + 5 e mostra o aviso de expiracao', () => {
    for (const hoje of DIAS_DE_BORDA) {
      const trocado = obterEstadoDoDia(hoje).conexoes.find(
        (conexao) =>
          conexao.espacoId === ESPACO_IDS.marcos &&
          conexao.instituicaoId === INSTITUICAO_IDS.trocado,
      );
      expect(trocado, hoje).toBeDefined();
      if (trocado) {
        expect(calcularDiasAteExpirar(trocado.expiraEm, hoje), hoje).toBe(5);
        expect(verificarAvisoExpiracao(trocado, hoje), hoje).toBe(true);
      }
    }
  });

  it('com duas conexoes ativas, a terceira instituicao e recusada por LIMITE_PLANO', () => {
    const conexoes = obterEstadoDoDia('2027-06-15').conexoes.filter(
      (conexao) => conexao.espacoId === ESPACO_IDS.marcos,
    );
    expect(conexoes.map((conexao) => conexao.status)).toEqual(['ATIVA', 'ATIVA']);
    const recusa = avaliarNovaConexao({
      plano: 'FREE',
      instituicaoId: INSTITUICAO_IDS.timbira,
      instituicaoAtiva: true,
      conexoes,
    });
    expect(recusa?.codigo).toBe('LIMITE_PLANO');
  });
});

describe('estado inicial da demonstracao', () => {
  const agora = obterInstanteDoDia('2026-12-15');
  const estado = montarEstadoDeDemonstracao({ agora, gerarId: criarGeradorDeIds() });

  it('consente e sincroniza no instante pedido, com prazo de 12 meses fora a Carteira Trocado de Marcos', () => {
    for (const conexao of estado.conexoes) {
      expect(conexao.consentidoEm).toBe(agora);
      expect(conexao.ultimaSincEm).toBe(agora);
    }
    const expiracoes = estado.conexoes.map((conexao) => conexao.expiraEm.slice(0, 10));
    expect(expiracoes.filter((data) => data === '2027-12-15')).toHaveLength(7);
    expect(expiracoes.filter((data) => data === '2026-12-20')).toHaveLength(1);
  });

  it('da ids unicos a todas as linhas geradas', () => {
    const ids = [
      ...estado.conexoes,
      ...estado.contas,
      ...estado.faturas,
      ...estado.transacoes,
      ...estado.recorrencias,
    ].map((linha) => linha.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('liga cada conta a uma conexao, e cada fatura e transacao a uma conta da carga', () => {
    const conexoes = new Set(estado.conexoes.map((conexao) => conexao.id));
    const contas = new Map(estado.contas.map((conta) => [conta.id, conta]));
    const faturas = new Map(estado.faturas.map((fatura) => [fatura.id, fatura]));
    expect(estado.contas.every((conta) => conexoes.has(conta.conexaoId))).toBe(true);
    expect(estado.faturas.every((fatura) => contas.get(fatura.contaId)?.tipo === 'CARTAO')).toBe(
      true,
    );
    expect(estado.transacoes.every((transacao) => contas.has(transacao.contaId))).toBe(true);
    for (const transacao of estado.transacoes.filter((item) => item.faturaId !== null)) {
      expect(faturas.get(transacao.faturaId ?? '')?.contaId).toBe(transacao.contaId);
    }
  });

  it('so traz transacoes com data ate hoje, todas categorizadas e sem categoria manual', () => {
    expect(estado.transacoes.every((transacao) => transacao.data <= '2026-12-15')).toBe(true);
    expect(estado.transacoes.every((transacao) => transacao.categoriaId !== '')).toBe(true);
    expect(estado.transacoes.every((transacao) => !transacao.categoriaManual)).toBe(true);
  });

  it('traz os envelopes dos cenarios no mes corrente', () => {
    expect(estado.envelopes).toEqual([
      expect.objectContaining({ id: ENVELOPE_IDS.alimentacaoCamila, mes: '2026-12' }),
      expect.objectContaining({ id: ENVELOPE_IDS.mercadoRodrigo, mes: '2026-12' }),
    ]);
  });

  it('preenche o dia de fechamento e de vencimento do cartao pela fatura aberta', () => {
    const cartao = estado.contas.find(
      (conta) => conta.apelido === 'Cartão Solário' && conta.limiteCentavos === 800000,
    );
    expect([cartao?.diaFechamento, cartao?.diaVencimento]).toEqual([12, 19]);
  });
});

describe('montarTransacoesDaSincronizacao', () => {
  const pedido = {
    instituicaoId: INSTITUICAO_IDS.solario,
    espacoId: ESPACO_IDS.camila,
    escopos: ['CONTAS', 'CARTOES'] as const,
    referencia: '2026-12-15',
  };
  const gerarId = criarGeradorDeIds();
  const gravados = montarDadosDaConexao({
    conexaoId: 'conexao',
    espacoId: ESPACO_IDS.camila,
    carga: obterCargaDaInstituicao(pedido),
    regras: REGRAS_CATEGORIZACAO,
    gerarId,
  });
  const cargaDepois = obterCargaDaInstituicao({ ...pedido, hoje: '2026-12-25' });

  function sincronizar(existentes: readonly { contaId: string; idExterno: string }[]) {
    return montarTransacoesDaSincronizacao({
      carga: cargaDepois,
      contas: gravados.contas,
      faturas: gravados.faturas,
      existentes,
      regras: REGRAS_CATEGORIZACAO,
      gerarId,
    });
  }

  it('traz só as transações que chegaram depois da conexão, nas contas gravadas', () => {
    const novas = sincronizar(gravados.transacoes);
    expect(novas.map((transacao) => transacao.idExterno)).toEqual([
      'camila-conta-25',
      'camila-cartao-18',
    ]);
    const contas = new Map(gravados.contas.map((conta) => [conta.id, conta.apelido]));
    expect(novas.map((transacao) => contas.get(transacao.contaId))).toEqual([
      'Conta Solário',
      'Cartão Solário',
    ]);
    expect(novas.every((transacao) => !transacao.categoriaManual)).toBe(true);
  });

  it('com todas já gravadas não traz nada, o que torna a sincronização idempotente', () => {
    const primeira = sincronizar(gravados.transacoes);
    expect(sincronizar([...gravados.transacoes, ...primeira])).toEqual([]);
  });

  it('categoriza as novas pela R7, como a importação da conexão', () => {
    const novas = sincronizar([]);
    const porIdExterno = new Map(gravados.transacoes.map((t) => [t.idExterno, t.categoriaId]));
    for (const transacao of novas.filter((t) => porIdExterno.has(t.idExterno))) {
      expect(transacao.categoriaId).toBe(porIdExterno.get(transacao.idExterno));
    }
  });

  it('liga a transação à fatura gravada pelo par conta e vencimento', () => {
    const novas = sincronizar([]);
    const comFatura = gravados.transacoes.filter((transacao) => transacao.faturaId !== null);
    for (const original of comFatura) {
      const nova = novas.find((transacao) => transacao.idExterno === original.idExterno);
      expect(nova?.faturaId).toBe(original.faturaId);
    }
  });
});

describe('extrairEstadoFinanceiro com o catálogo do estado', () => {
  it('usa os nomes de instituição e categoria do estado quando ele traz um catálogo', () => {
    const estado = obterEstadoDoDia('2026-12-15');
    const instituicoes = estado.instituicoes.map((instituicao) => ({
      ...instituicao,
      nome: `${instituicao.nome} (renomeada)`,
    }));
    const categorias = estado.categorias.map((categoria) => ({
      ...categoria,
      nome: `${categoria.nome} (renomeada)`,
    }));
    const financeiro = extrairEstadoFinanceiro(
      { ...estado, instituicoes, categorias },
      ESPACO_IDS.camila,
    );
    expect(financeiro.contas.every((conta) => conta.instituicao.endsWith('(renomeada)'))).toBe(
      true,
    );
    expect(financeiro.envelopes.map((envelope) => envelope.categoria)).toEqual([
      'Alimentação (renomeada)',
    ]);
  });
});
