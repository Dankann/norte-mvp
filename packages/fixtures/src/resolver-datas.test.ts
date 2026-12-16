import {
  ESCOPOS,
  PRAZOS_MESES,
  STATUS_FATURA,
  TIPOS_CONTA,
  TIPOS_TRANSACAO,
  categorizarDescricao,
  encontrarRegra,
  listarTiposContaPermitidos,
  normalizarTexto,
  obterMes,
  somarDias,
  somarMeses,
  type Data,
} from '@norte/domain';
import { describe, expect, it } from 'vitest';
import {
  CATEGORIA_IDS,
  CATEGORIA_OUTROS_ID,
  CHAVES_CATEGORIA,
  INSTITUICAO_IDS,
  REGRAS_CATEGORIZACAO,
  type ChaveCategoria,
} from './catalogo.js';
import {
  ARQUIVOS_INSTITUICAO,
  listarTransacoesParaSincronizar,
  obterCargaDaInstituicao,
  resolverDataRelativa,
  type ArquivoInstituicao,
  type CenarioDaCarga,
  type ConteudoDaCarga,
  type DataRelativa,
  type TransacaoDaCarga,
} from './resolver-datas.js';
import { DIAS_DE_BORDA, listarDiasDe2027e2028 } from './testes/apoio.js';
import {
  CHAVES_ESPACO,
  ENVELOPES_DE_CENARIO,
  ESPACO_IDS,
  MEMBROS,
  USUARIO_IDS,
  type ChaveUsuario,
} from './usuarios.js';

const DIAS_DO_ANO = listarDiasDe2027e2028();
const PADRAO_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface ConteudoNomeado {
  nome: string;
  arquivo: ArquivoInstituicao;
  conteudo: ConteudoDaCarga;
  cenario: CenarioDaCarga | null;
}

function listarConteudos(): ConteudoNomeado[] {
  return ARQUIVOS_INSTITUICAO.flatMap((arquivo) => [
    {
      nome: `${arquivo.instituicao}, carga padrão`,
      arquivo,
      conteudo: arquivo.cargaPadrao,
      cenario: null,
    },
    ...arquivo.cenarios.map((cenario) => ({
      nome: `${arquivo.instituicao}, cenário de ${cenario.espaco}`,
      arquivo,
      conteudo: cenario,
      cenario,
    })),
  ]);
}

function ehInteiro(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor);
}

function conferirDataRelativa(data: unknown): string[] {
  if (typeof data !== 'object' || data === null) {
    return ['data ausente'];
  }
  const chaves = Object.keys(data);
  if (chaves.length !== 1) {
    return [`data com campos ${chaves.join(', ')}`];
  }
  const valor: unknown = Object.values(data)[0];
  if (chaves[0] === 'diasAPartirDeHoje' && ehInteiro(valor)) {
    return [];
  }
  if (chaves[0] === 'diaDoMesCorrente' && ehInteiro(valor) && valor >= 1 && valor <= 31) {
    return [];
  }
  return [`data inválida ${JSON.stringify(data)}`];
}

function conferirFormato({ conteudo, cenario }: ConteudoNomeado): string[] {
  const problemas: string[] = [];
  const contas = new Map(conteudo.contas.map((conta) => [conta.chave, conta]));
  if (contas.size !== conteudo.contas.length) {
    problemas.push('chave de conta repetida');
  }
  if (new Set(conteudo.contas.map((conta) => conta.apelido)).size !== conteudo.contas.length) {
    problemas.push('apelido de conta repetido');
  }
  for (const conta of conteudo.contas) {
    if (!(TIPOS_CONTA as readonly string[]).includes(conta.tipo)) {
      problemas.push(`tipo de conta ${conta.tipo}`);
    }
    if (!ehInteiro(conta.saldoCentavos) || conta.saldoCentavos < 0) {
      problemas.push(`saldo de ${conta.chave}`);
    }
    const temLimite = conta.limiteCentavos !== undefined;
    if (temLimite !== (conta.tipo === 'CARTAO')) {
      problemas.push(`limite de ${conta.chave}`);
    }
    if (temLimite && (!ehInteiro(conta.limiteCentavos) || (conta.limiteCentavos ?? 0) <= 0)) {
      problemas.push(`limite de ${conta.chave}`);
    }
  }
  const faturas = new Set<string>();
  for (const fatura of conteudo.faturas) {
    faturas.add(`${fatura.conta}:${fatura.chave}`);
    if (contas.get(fatura.conta)?.tipo !== 'CARTAO') {
      problemas.push(`fatura ${fatura.chave} fora de cartão`);
    }
    if (!(STATUS_FATURA as readonly string[]).includes(fatura.status)) {
      problemas.push(`status da fatura ${fatura.chave}`);
    }
    if (!ehInteiro(fatura.valorParcialCentavos) || fatura.valorParcialCentavos <= 0) {
      problemas.push(`valor da fatura ${fatura.chave}`);
    }
    problemas.push(
      ...conferirDataRelativa(fatura.fechamento),
      ...conferirDataRelativa(fatura.vencimento),
    );
  }
  if (faturas.size !== conteudo.faturas.length) {
    problemas.push('chave de fatura repetida');
  }
  for (const transacao of conteudo.transacoes) {
    const nome = `transação ${transacao.idExterno}`;
    if (!contas.has(transacao.conta)) {
      problemas.push(`${nome}: conta ${transacao.conta}`);
    }
    if (!transacao.idExterno || !transacao.descricao) {
      problemas.push(`${nome}: idExterno ou descrição vazios`);
    }
    if (!ehInteiro(transacao.valorCentavos) || transacao.valorCentavos <= 0) {
      problemas.push(`${nome}: valor`);
    }
    if (!(TIPOS_TRANSACAO as readonly string[]).includes(transacao.tipo)) {
      problemas.push(`${nome}: tipo`);
    }
    if (!(CHAVES_CATEGORIA as readonly string[]).includes(transacao.categoriaEsperada)) {
      problemas.push(`${nome}: categoria ${transacao.categoriaEsperada}`);
    }
    problemas.push(...conferirDataRelativa(transacao.data).map((erro) => `${nome}: ${erro}`));
    const parcelada = [transacao.parcelaAtual, transacao.parcelasTotal, transacao.compraId];
    const quantas = parcelada.filter((campo) => campo !== undefined).length;
    if (quantas !== 0 && quantas !== 3) {
      problemas.push(`${nome}: parcela incompleta`);
    }
    if (
      quantas === 3 &&
      (!ehInteiro(transacao.parcelaAtual) ||
        !ehInteiro(transacao.parcelasTotal) ||
        transacao.parcelaAtual < 1 ||
        transacao.parcelaAtual > transacao.parcelasTotal ||
        !PADRAO_UUID.test(transacao.compraId ?? ''))
    ) {
      problemas.push(`${nome}: parcela inválida`);
    }
    if (transacao.fatura !== undefined && !faturas.has(`${transacao.conta}:${transacao.fatura}`)) {
      problemas.push(`${nome}: fatura ${transacao.fatura}`);
    }
  }
  for (const recorrencia of conteudo.recorrencias) {
    if (!contas.has(recorrencia.conta)) {
      problemas.push(`recorrência ${recorrencia.descricao}: conta`);
    }
    if (!ehInteiro(recorrencia.valorEstimadoCentavos) || recorrencia.valorEstimadoCentavos <= 0) {
      problemas.push(`recorrência ${recorrencia.descricao}: valor`);
    }
    if (!('diasAPartirDeHoje' in recorrencia.data)) {
      problemas.push(`recorrência ${recorrencia.descricao}: data`);
    }
  }
  if (cenario) {
    problemas.push(...conferirCenario(cenario));
  }
  return problemas;
}

function conferirCenario(cenario: CenarioDaCarga): string[] {
  const problemas: string[] = [];
  if (!(CHAVES_ESPACO as readonly string[]).includes(cenario.espaco)) {
    problemas.push(`espaço ${cenario.espaco}`);
  }
  const membro = MEMBROS.some(
    (item) =>
      item.espacoId === ESPACO_IDS[cenario.espaco] &&
      item.usuarioId === USUARIO_IDS[cenario.consentidoPor],
  );
  if (!membro) {
    problemas.push(`${cenario.consentidoPor} não é membro de ${cenario.espaco}`);
  }
  if (
    cenario.escopos.length === 0 ||
    cenario.escopos.some((escopo) => !(ESCOPOS as readonly string[]).includes(escopo))
  ) {
    problemas.push(`escopos ${cenario.escopos.join(',')}`);
  }
  const tiposPermitidos = listarTiposContaPermitidos(cenario.escopos);
  if (cenario.contas.some((conta) => !tiposPermitidos.includes(conta.tipo))) {
    problemas.push('conta fora dos escopos do cenário');
  }
  const temPrazo = cenario.prazoMeses !== undefined;
  if (temPrazo === (cenario.expiraEm !== undefined)) {
    problemas.push('precisa de prazoMeses ou de expiraEm, e só de um deles');
  }
  if (temPrazo && !(PRAZOS_MESES as readonly number[]).includes(cenario.prazoMeses ?? 0)) {
    problemas.push(`prazo ${cenario.prazoMeses}`);
  }
  return problemas;
}

function obterCategoriaPelasRegras(descricao: string): string {
  return categorizarDescricao(descricao, REGRAS_CATEGORIZACAO, CATEGORIA_OUTROS_ID);
}

function obterDiasAPartirDeHoje(data: DataRelativa): number | null {
  return 'diasAPartirDeHoje' in data ? data.diasAPartirDeHoje : null;
}

function listarCenariosDoTitular(titular: ChaveUsuario) {
  return ARQUIVOS_INSTITUICAO.flatMap((arquivo) =>
    arquivo.cenarios
      .filter((cenario) => cenario.consentidoPor === titular)
      .map((cenario) => ({ arquivo, cenario })),
  );
}

const TITULARES: ChaveUsuario[] = ['camila', 'rodrigo', 'leticia', 'marcos'];

describe('formato da carga', () => {
  it('tem um arquivo por instituicao do catalogo', () => {
    expect(ARQUIVOS_INSTITUICAO.map((arquivo) => arquivo.instituicao).sort()).toEqual([
      'cumeeira',
      'solario',
      'timbira',
      'trocado',
    ]);
  });

  it.each(listarConteudos().map((item) => [item.nome, item] as const))(
    '%s tem contas, faturas, transacoes e recorrencias no formato esperado',
    (_nome, item) => {
      expect(conferirFormato(item)).toEqual([]);
    },
  );

  it('a carga padrao de cada instituicao tem contas e transacoes, e nao tem recorrencia', () => {
    for (const arquivo of ARQUIVOS_INSTITUICAO) {
      expect(arquivo.cargaPadrao.contas.length, arquivo.instituicao).toBeGreaterThan(0);
      expect(arquivo.cargaPadrao.transacoes.length, arquivo.instituicao).toBeGreaterThan(0);
      expect(arquivo.cargaPadrao.recorrencias, arquivo.instituicao).toEqual([]);
    }
  });

  it('cada espaco tem no maximo um cenario por instituicao', () => {
    for (const arquivo of ARQUIVOS_INSTITUICAO) {
      const espacos = arquivo.cenarios.map((cenario) => cenario.espaco);
      expect(new Set(espacos).size, arquivo.instituicao).toBe(espacos.length);
    }
  });

  it('nao tem data absoluta em nenhum arquivo', () => {
    for (const arquivo of ARQUIVOS_INSTITUICAO) {
      expect(JSON.stringify(arquivo), arquivo.instituicao).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    }
  });

  it('o idExterno e unico dentro de cada conta', () => {
    for (const { nome, conteudo } of listarConteudos()) {
      for (const conta of conteudo.contas) {
        const ids = conteudo.transacoes
          .filter((transacao) => transacao.conta === conta.chave)
          .map((transacao) => transacao.idExterno);
        expect(new Set(ids).size, `${nome}, ${conta.chave}`).toBe(ids.length);
      }
    }
  });

  it('o saldo de cada conta CARTAO e igual ao valor da sua fatura ABERTA', () => {
    for (const { nome, conteudo } of listarConteudos()) {
      for (const conta of conteudo.contas.filter((item) => item.tipo === 'CARTAO')) {
        const abertas = conteudo.faturas.filter(
          (fatura) => fatura.conta === conta.chave && fatura.status === 'ABERTA',
        );
        expect(
          abertas.map((fatura) => fatura.valorParcialCentavos),
          nome,
        ).toEqual([conta.saldoCentavos]);
      }
    }
  });

  it('as recorrencias de cenario tem diasAPartirDeHoje de 3 a 27', () => {
    const recorrencias = ARQUIVOS_INSTITUICAO.flatMap((arquivo) =>
      arquivo.cenarios.flatMap((cenario) => cenario.recorrencias),
    );
    expect(recorrencias).toHaveLength(8);
    for (const recorrencia of recorrencias) {
      const dias = recorrencia.data.diasAPartirDeHoje;
      expect(dias, recorrencia.descricao).toBeGreaterThanOrEqual(3);
      expect(dias, recorrencia.descricao).toBeLessThanOrEqual(27);
    }
  });

  it('as parcelas de uma compra ficam na mesma conta, com descricao, valor e total iguais e sem lacuna', () => {
    const compras = new Map<string, TransacaoDaCarga[]>();
    for (const { conteudo } of listarConteudos()) {
      for (const transacao of conteudo.transacoes.filter((item) => item.compraId)) {
        const chave = transacao.compraId ?? '';
        compras.set(chave, [...(compras.get(chave) ?? []), transacao]);
      }
    }
    expect(compras.size).toBe(5);
    for (const [compraId, parcelas] of compras) {
      const ordenadas = [...parcelas].sort((a, b) => (a.parcelaAtual ?? 0) - (b.parcelaAtual ?? 0));
      expect(
        ordenadas.map((parcela) => parcela.parcelaAtual),
        compraId,
      ).toEqual(ordenadas.map((_parcela, indice) => indice + 1));
      const primeira = ordenadas[0];
      for (const parcela of ordenadas) {
        expect(
          [parcela.conta, parcela.descricao, parcela.valorCentavos, parcela.parcelasTotal],
          compraId,
        ).toEqual([
          primeira?.conta,
          primeira?.descricao,
          primeira?.valorCentavos,
          primeira?.parcelasTotal,
        ]);
        expect(parcela.categoriaEsperada, compraId).toBe('compras');
      }
      const dias = ordenadas.map((parcela) => obterDiasAPartirDeHoje(parcela.data) ?? 0);
      expect(dias, compraId).toEqual([...dias].sort((a, b) => a - b));
    }
  });
});

describe('categorizacao das descricoes', () => {
  it('toda descricao cai, pela R7 com as regras do catalogo, na categoria pretendida', () => {
    for (const { nome, conteudo } of listarConteudos()) {
      for (const transacao of conteudo.transacoes) {
        expect(
          obterCategoriaPelasRegras(transacao.descricao),
          `${nome}: ${transacao.descricao}`,
        ).toBe(CATEGORIA_IDS[transacao.categoriaEsperada]);
      }
    }
  });

  it('a saida de Outros e uma descricao que nao casa com nenhuma regra', () => {
    const outros = listarConteudos().flatMap(({ conteudo }) =>
      conteudo.transacoes.filter((transacao) => transacao.categoriaEsperada === 'outros'),
    );
    expect(outros.length).toBeGreaterThan(0);
    for (const transacao of outros) {
      expect(encontrarRegra(transacao.descricao, REGRAS_CATEGORIZACAO), transacao.descricao).toBe(
        null,
      );
    }
  });
});

describe('historico de cada titular', () => {
  it.each(TITULARES)('%s tem transacoes desde hoje - 90 ou antes', (titular) => {
    const dias = listarCenariosDoTitular(titular).flatMap(({ cenario }) =>
      cenario.transacoes.map((transacao) => obterDiasAPartirDeHoje(transacao.data) ?? 0),
    );
    expect(Math.min(...dias)).toBeLessThanOrEqual(-90);
  });

  it.each(TITULARES)('%s tem saidas nas doze categorias padrao', (titular) => {
    const categorias = new Set(
      listarCenariosDoTitular(titular).flatMap(({ cenario }) =>
        cenario.transacoes
          .filter((transacao) => transacao.tipo === 'SAIDA')
          .map((transacao) => obterCategoriaPelasRegras(transacao.descricao)),
      ),
    );
    expect([...categorias].sort()).toEqual(Object.values(CATEGORIA_IDS).sort());
  });

  it.each(TITULARES)(
    '%s tem ao menos um salario em cada mes do historico, em todos os dias de 2027 e de 2028',
    (titular) => {
      const cenarios = listarCenariosDoTitular(titular);
      for (const hoje of [...DIAS_DE_BORDA, ...DIAS_DO_ANO]) {
        const transacoes = cenarios.flatMap(
          ({ arquivo, cenario }) =>
            obterCargaDaInstituicao({
              instituicaoId: INSTITUICAO_IDS[arquivo.instituicao],
              espacoId: ESPACO_IDS[cenario.espaco],
              escopos: cenario.escopos,
              referencia: hoje,
            }).transacoes,
        );
        const meses = new Set(
          transacoes
            .filter(
              (transacao) =>
                transacao.tipo === 'ENTRADA' &&
                normalizarTexto(transacao.descricao).includes('salario'),
            )
            .map((transacao) => obterMes(transacao.data)),
        );
        const maisAntiga = transacoes.map((transacao) => transacao.data).sort()[0] ?? hoje;
        for (let dia = maisAntiga; obterMes(dia) <= obterMes(hoje); dia = somarMeses(dia, 1)) {
          expect(meses.has(obterMes(dia)), `${titular} em ${hoje}, mês ${obterMes(dia)}`).toBe(
            true,
          );
        }
      }
    },
  );
});

describe('envelopes dos cenarios', () => {
  it('no espaco com envelope, toda saida da categoria sem diaDoMesCorrente tem diasAPartirDeHoje <= -31', () => {
    for (const envelope of ENVELOPES_DE_CENARIO) {
      const transacoes = ARQUIVOS_INSTITUICAO.flatMap((arquivo) =>
        arquivo.cenarios
          .filter((cenario) => ESPACO_IDS[cenario.espaco] === envelope.espacoId)
          .flatMap((cenario) => cenario.transacoes),
      ).filter(
        (transacao) =>
          transacao.tipo === 'SAIDA' &&
          obterCategoriaPelasRegras(transacao.descricao) === envelope.categoriaId,
      );
      expect(transacoes.some((transacao) => 'diaDoMesCorrente' in transacao.data)).toBe(true);
      for (const transacao of transacoes) {
        const dias = obterDiasAPartirDeHoje(transacao.data);
        if (dias !== null) {
          expect(dias, transacao.idExterno).toBeLessThanOrEqual(-31);
        }
      }
    }
  });

  it('a carga padrao segue a mesma regra para Alimentacao e Mercado, para nao mexer nos envelopes', () => {
    const categorias = new Set<string>([CATEGORIA_IDS.alimentacao, CATEGORIA_IDS.mercado]);
    for (const arquivo of ARQUIVOS_INSTITUICAO) {
      for (const transacao of arquivo.cargaPadrao.transacoes) {
        if (
          transacao.tipo === 'SAIDA' &&
          categorias.has(obterCategoriaPelasRegras(transacao.descricao))
        ) {
          expect(obterDiasAPartirDeHoje(transacao.data), transacao.idExterno).toBeLessThanOrEqual(
            -31,
          );
        }
      }
    }
  });
});

describe('ligacao entre compra no cartao e fatura', () => {
  it('a compra ligada cai no ciclo da fatura, depois do fechamento anterior e ate o fechamento, em todos os dias', () => {
    for (const { nome, conteudo } of listarConteudos()) {
      for (const transacao of conteudo.transacoes.filter((item) => item.fatura)) {
        const fatura = conteudo.faturas.find(
          (item) => item.conta === transacao.conta && item.chave === transacao.fatura,
        );
        expect(fatura, `${nome}: ${transacao.idExterno}`).toBeDefined();
        for (const hoje of [...DIAS_DE_BORDA, ...DIAS_DO_ANO]) {
          if (!fatura) {
            break;
          }
          const fechamento = resolverDataRelativa(fatura.fechamento, hoje);
          const data = resolverDataRelativa(transacao.data, hoje);
          const mensagem = `${nome}: ${transacao.idExterno} em ${hoje}`;
          expect(data <= fechamento, mensagem).toBe(true);
          expect(data > somarMeses(fechamento, -1), mensagem).toBe(true);
        }
      }
    }
  });
});

describe('resolucao das datas', () => {
  it('diasAPartirDeHoje soma dias a referencia e diaDoMesCorrente fica no mes, limitado a hoje', () => {
    expect(resolverDataRelativa({ diasAPartirDeHoje: 18 }, '2026-12-15')).toBe('2027-01-02');
    expect(resolverDataRelativa({ diasAPartirDeHoje: -15 }, '2026-12-15')).toBe('2026-11-30');
    expect(resolverDataRelativa({ diaDoMesCorrente: 24 }, '2026-12-15')).toBe('2026-12-15');
    expect(resolverDataRelativa({ diaDoMesCorrente: 6 }, '2026-12-15')).toBe('2026-12-06');
  });

  it('a recorrencia grava como dia previsto o dia do mes da data resolvida', () => {
    const carga = obterCargaDaInstituicao({
      instituicaoId: INSTITUICAO_IDS.timbira,
      espacoId: ESPACO_IDS.rodrigo,
      escopos: ['CONTAS', 'CARTOES'],
      referencia: '2026-12-15',
    });
    expect(carga.recorrencias.map((item) => [item.descricao, item.diaPrevisto])).toEqual([
      ['Fibralar Internet', 22],
      ['Cinelume Streaming', 4],
    ]);
  });

  it('no dia 1 todas as transacoes de diaDoMesCorrente ficam no proprio dia 1', () => {
    const carga = obterCargaDaInstituicao({
      instituicaoId: INSTITUICAO_IDS.timbira,
      espacoId: ESPACO_IDS.camila,
      escopos: ['CONTAS', 'CARTOES'],
      referencia: '2028-03-01',
    });
    const doMes = carga.transacoes.filter((transacao) =>
      ['camila-cartao-01', 'camila-cartao-02', 'camila-cartao-03'].includes(transacao.idExterno),
    );
    expect(doMes.map((transacao) => transacao.data)).toEqual([
      '2028-03-01',
      '2028-03-01',
      '2028-03-01',
    ]);
  });
});

describe('obterCargaDaInstituicao', () => {
  it('entrega o cenario do espaco quando ele existe', () => {
    const carga = obterCargaDaInstituicao({
      instituicaoId: INSTITUICAO_IDS.solario,
      espacoId: ESPACO_IDS.camila,
      escopos: ['CONTAS', 'CARTOES'],
      referencia: '2026-12-15',
    });
    expect(carga.origem).toBe('CENARIO');
    expect(carga.contas.map((conta) => [conta.apelido, conta.saldoCentavos])).toEqual([
      ['Conta Solário', 230000],
      ['Poupança Solário', 800000],
      ['Cartão Solário', 184000],
    ]);
  });

  it('entrega a carga padrao a um espaco sem cenario para a instituicao', () => {
    const carga = obterCargaDaInstituicao({
      instituicaoId: INSTITUICAO_IDS.trocado,
      espacoId: ESPACO_IDS.camila,
      escopos: ['CONTAS'],
      referencia: '2026-12-15',
    });
    expect(carga.origem).toBe('PADRAO');
    expect(carga.contas.map((conta) => conta.apelido)).toEqual(['Carteira Trocado']);
    expect(carga.recorrencias).toEqual([]);
  });

  it('entrega a carga padrao a um espaco novo, fora da demonstracao', () => {
    const carga = obterCargaDaInstituicao({
      instituicaoId: INSTITUICAO_IDS.solario,
      espacoId: '99999999-0000-4000-8000-000000000001',
      escopos: ['CONTAS', 'CARTOES', 'INVESTIMENTOS'],
      referencia: '2026-12-15',
    });
    expect(carga.origem).toBe('PADRAO');
  });

  it('filtra pelos escopos: so contas dos tipos permitidos, e as faturas, transacoes e recorrencias delas', () => {
    const carga = obterCargaDaInstituicao({
      instituicaoId: INSTITUICAO_IDS.solario,
      espacoId: ESPACO_IDS.camila,
      escopos: ['CONTAS'],
      referencia: '2026-12-15',
    });
    expect(carga.contas.map((conta) => conta.tipo)).toEqual(['CORRENTE', 'POUPANCA']);
    expect(carga.faturas).toEqual([]);
    expect(carga.transacoes.every((transacao) => transacao.conta !== 'cartao')).toBe(true);
    expect(carga.recorrencias.map((recorrencia) => recorrencia.descricao)).toEqual([
      'Academia Vigor',
    ]);
  });

  it('so entrega transacoes com data ate hoje', () => {
    const carga = obterCargaDaInstituicao({
      instituicaoId: INSTITUICAO_IDS.solario,
      espacoId: ESPACO_IDS.camila,
      escopos: ['CONTAS', 'CARTOES'],
      referencia: '2026-12-15',
    });
    expect(carga.transacoes.every((transacao) => transacao.data <= '2026-12-15')).toBe(true);
    expect(carga.transacoes.map((transacao) => transacao.idExterno)).not.toContain(
      'camila-conta-25',
    );
  });

  it('preenche dia de fechamento e de vencimento so no cartao', () => {
    const carga = obterCargaDaInstituicao({
      instituicaoId: INSTITUICAO_IDS.timbira,
      espacoId: ESPACO_IDS.rodrigo,
      escopos: ['CONTAS', 'CARTOES'],
      referencia: '2026-12-15',
    });
    expect(
      carga.contas.map((conta) => [conta.apelido, conta.diaFechamento, conta.diaVencimento]),
    ).toEqual([
      ['Conta Timbira', null, null],
      ['Cartão Timbira', 9, 16],
    ]);
  });

  it('recusa instituicao fora do catalogo', () => {
    expect(() =>
      obterCargaDaInstituicao({
        instituicaoId: '99999999-0000-4000-8000-000000000001',
        espacoId: ESPACO_IDS.camila,
        escopos: ['CONTAS'],
        referencia: '2026-12-15',
      }),
    ).toThrow();
  });
});

describe('listarTransacoesParaSincronizar', () => {
  const pedido = {
    instituicaoId: INSTITUICAO_IDS.solario,
    espacoId: ESPACO_IDS.camila,
    escopos: ['CONTAS', 'CARTOES'] as const,
    referencia: '2026-12-15' as Data,
  };

  it('com hoje igual a referencia entrega o mesmo que a conexao gravou', () => {
    expect(listarTransacoesParaSincronizar({ ...pedido, hoje: '2026-12-15' })).toEqual(
      obterCargaDaInstituicao(pedido).transacoes,
    );
  });

  it('dias depois traz as transacoes que chegaram ate hoje, com as datas da referencia original', () => {
    const iniciais = obterCargaDaInstituicao(pedido).transacoes;
    const depois = listarTransacoesParaSincronizar({
      ...pedido,
      hoje: somarDias('2026-12-15', 10),
    });
    expect(depois).toEqual(expect.arrayContaining(iniciais));
    const novas = depois.filter(
      (transacao) => !iniciais.some((inicial) => inicial.idExterno === transacao.idExterno),
    );
    expect(novas.map((transacao) => [transacao.idExterno, transacao.data])).toEqual([
      ['camila-conta-25', '2026-12-18'],
      ['camila-cartao-18', '2026-12-21'],
    ]);
  });

  it('com hoje no mes seguinte, as transacoes de diaDoMesCorrente continuam no mes da referencia', () => {
    const depois = listarTransacoesParaSincronizar({ ...pedido, hoje: '2027-01-20' });
    const doMes = depois.filter((transacao) =>
      ['camila-conta-06', 'camila-conta-07'].includes(transacao.idExterno),
    );
    expect(doMes.map((transacao) => transacao.data)).toEqual(['2026-12-06', '2026-12-15']);
  });
});

describe('cobertura das chaves de categoria', () => {
  it('toda categoria fora de Outros tem uma descricao na carga que cai nela', () => {
    const usadas = new Set<ChaveCategoria>(
      listarConteudos().flatMap(({ conteudo }) =>
        conteudo.transacoes.map((transacao) => transacao.categoriaEsperada),
      ),
    );
    expect([...usadas].sort()).toEqual([...CHAVES_CATEGORIA].sort());
  });
});
