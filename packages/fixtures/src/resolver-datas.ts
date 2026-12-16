import {
  limitarDiaAoMesCorrente,
  listarTiposContaPermitidos,
  obterDiaDoMes,
  somarDias,
  type Data,
  type Escopo,
  type PrazoMeses,
  type StatusFatura,
  type TipoConta,
  type TipoTransacao,
} from '@norte/domain';
import { obterInstituicao, type ChaveCategoria, type ChaveInstituicao } from './catalogo.js';
import bancoSolario from './instituicoes/banco-solario.json' with { type: 'json' };
import bancoTimbira from './instituicoes/banco-timbira.json' with { type: 'json' };
import carteiraTrocado from './instituicoes/carteira-trocado.json' with { type: 'json' };
import corretoraCumeeira from './instituicoes/corretora-cumeeira.json' with { type: 'json' };
import { ESPACO_IDS, type ChaveEspaco, type ChaveUsuario } from './usuarios.js';

/** Data relativa ao dia de referência. Nenhuma data da carga é absoluta. */
export type DataRelativa = { diasAPartirDeHoje: number } | { diaDoMesCorrente: number };

export interface ContaDaCarga {
  /** Identifica a conta dentro do arquivo; transações, faturas e recorrências apontam para ela. */
  chave: string;
  tipo: TipoConta;
  apelido: string;
  saldoCentavos: number;
  /** Só em `CARTAO`. */
  limiteCentavos?: number;
}

export interface FaturaDaCarga {
  chave: string;
  conta: string;
  status: StatusFatura;
  valorParcialCentavos: number;
  fechamento: DataRelativa;
  vencimento: DataRelativa;
}

export interface TransacaoDaCarga {
  /** Único dentro da conta: a sincronização faz upsert por `(conta_id, id_externo)`. */
  idExterno: string;
  conta: string;
  data: DataRelativa;
  descricao: string;
  valorCentavos: number;
  tipo: TipoTransacao;
  /** Categoria em que a descrição deve cair pela R7. Só documenta e testa a carga; não é gravada. */
  categoriaEsperada: ChaveCategoria;
  parcelaAtual?: number;
  parcelasTotal?: number;
  compraId?: string;
  /** Chave da fatura do mesmo cartão a que a compra pertence, quando ela está na carga. */
  fatura?: string;
}

export interface RecorrenciaDaCarga {
  conta: string;
  descricao: string;
  valorEstimadoCentavos: number;
  /** O `dia_previsto` é o dia do mês desta data. */
  data: { diasAPartirDeHoje: number };
}

export interface ConteudoDaCarga {
  contas: ContaDaCarga[];
  faturas: FaturaDaCarga[];
  transacoes: TransacaoDaCarga[];
  recorrencias: RecorrenciaDaCarga[];
}

/** Cenário de uma persona: substitui a carga padrão da instituição no espaço dela. */
export interface CenarioDaCarga extends ConteudoDaCarga {
  espaco: ChaveEspaco;
  consentidoPor: ChaveUsuario;
  escopos: Escopo[];
  /** Prazo do consentimento. Ausente quando o cenário fixa `expiraEm`. */
  prazoMeses?: PrazoMeses;
  expiraEm?: { diasAPartirDeHoje: number };
}

export interface ArquivoInstituicao {
  instituicao: ChaveInstituicao;
  cargaPadrao: ConteudoDaCarga;
  cenarios: CenarioDaCarga[];
}

export interface ContaResolvida {
  chave: string;
  tipo: TipoConta;
  /** Único dentro da carga: é por ele que uma conta gravada é reencontrada na sincronização. */
  apelido: string;
  saldoCentavos: number;
  limiteCentavos: number | null;
  /** Dias do mês do fechamento e do vencimento da fatura `ABERTA`, só em `CARTAO`. */
  diaFechamento: number | null;
  diaVencimento: number | null;
}

export interface FaturaResolvida {
  chave: string;
  conta: string;
  status: StatusFatura;
  valorParcialCentavos: number;
  fechamento: Data;
  vencimento: Data;
}

export interface TransacaoResolvida {
  idExterno: string;
  conta: string;
  data: Data;
  descricao: string;
  valorCentavos: number;
  tipo: TipoTransacao;
  parcelaAtual: number | null;
  parcelasTotal: number | null;
  compraId: string | null;
  fatura: string | null;
}

export interface RecorrenciaResolvida {
  conta: string;
  descricao: string;
  valorEstimadoCentavos: number;
  diaPrevisto: number;
}

export interface CargaResolvida {
  instituicaoId: string;
  /** `CENARIO` quando o espaço tem cenário próprio para a instituição. */
  origem: 'CENARIO' | 'PADRAO';
  contas: ContaResolvida[];
  faturas: FaturaResolvida[];
  /** Só as transações com data até `hoje`. */
  transacoes: TransacaoResolvida[];
  recorrencias: RecorrenciaResolvida[];
}

export interface PedidoDeCarga {
  instituicaoId: string;
  espacoId: string;
  escopos: readonly Escopo[];
  /** Dia em que a conexão foi criada. As sincronizações seguintes usam o mesmo dia (ADR-10). */
  referencia: Data;
  /** Até que dia entram transações. Ao conectar é a própria referência. */
  hoje?: Data;
}

// Os tipos dos JSON importados são largos (string no lugar dos enums). O formato de cada arquivo é
// conferido nos testes da carga.
export const ARQUIVOS_INSTITUICAO: readonly ArquivoInstituicao[] = [
  bancoSolario as ArquivoInstituicao,
  bancoTimbira as ArquivoInstituicao,
  carteiraTrocado as ArquivoInstituicao,
  corretoraCumeeira as ArquivoInstituicao,
];

export function resolverDataRelativa(data: DataRelativa, referencia: Data): Data {
  return 'diasAPartirDeHoje' in data
    ? somarDias(referencia, data.diasAPartirDeHoje)
    : limitarDiaAoMesCorrente(referencia, data.diaDoMesCorrente);
}

export function obterArquivoDaInstituicao(instituicaoId: string): ArquivoInstituicao {
  const instituicao = obterInstituicao(instituicaoId);
  const arquivo = ARQUIVOS_INSTITUICAO.find((item) => item.instituicao === instituicao?.chave);
  if (!arquivo) {
    throw new Error(`Instituição sem carga fictícia: ${instituicaoId}`);
  }
  return arquivo;
}

export function obterCenario(instituicaoId: string, espacoId: string): CenarioDaCarga | undefined {
  return obterArquivoDaInstituicao(instituicaoId).cenarios.find(
    (cenario) => ESPACO_IDS[cenario.espaco] === espacoId,
  );
}

function resolverConteudo(
  conteudo: ConteudoDaCarga,
  escopos: readonly Escopo[],
  referencia: Data,
  hoje: Data,
): Omit<CargaResolvida, 'instituicaoId' | 'origem'> {
  const tiposPermitidos = listarTiposContaPermitidos(escopos);
  const contasDaCarga = conteudo.contas.filter((conta) => tiposPermitidos.includes(conta.tipo));
  const chavesPermitidas = new Set(contasDaCarga.map((conta) => conta.chave));

  const faturas: FaturaResolvida[] = conteudo.faturas
    .filter((fatura) => chavesPermitidas.has(fatura.conta))
    .map((fatura) => ({
      chave: fatura.chave,
      conta: fatura.conta,
      status: fatura.status,
      valorParcialCentavos: fatura.valorParcialCentavos,
      fechamento: resolverDataRelativa(fatura.fechamento, referencia),
      vencimento: resolverDataRelativa(fatura.vencimento, referencia),
    }));

  const contas: ContaResolvida[] = contasDaCarga.map((conta) => {
    const aberta = faturas.find(
      (fatura) => fatura.conta === conta.chave && fatura.status === 'ABERTA',
    );
    return {
      chave: conta.chave,
      tipo: conta.tipo,
      apelido: conta.apelido,
      saldoCentavos: conta.saldoCentavos,
      limiteCentavos: conta.limiteCentavos ?? null,
      diaFechamento: aberta ? obterDiaDoMes(aberta.fechamento) : null,
      diaVencimento: aberta ? obterDiaDoMes(aberta.vencimento) : null,
    };
  });

  const transacoes: TransacaoResolvida[] = conteudo.transacoes
    .filter((transacao) => chavesPermitidas.has(transacao.conta))
    .map((transacao) => ({
      idExterno: transacao.idExterno,
      conta: transacao.conta,
      data: resolverDataRelativa(transacao.data, referencia),
      descricao: transacao.descricao,
      valorCentavos: transacao.valorCentavos,
      tipo: transacao.tipo,
      parcelaAtual: transacao.parcelaAtual ?? null,
      parcelasTotal: transacao.parcelasTotal ?? null,
      compraId: transacao.compraId ?? null,
      fatura: transacao.fatura ?? null,
    }))
    .filter((transacao) => transacao.data <= hoje);

  const recorrencias: RecorrenciaResolvida[] = conteudo.recorrencias
    .filter((recorrencia) => chavesPermitidas.has(recorrencia.conta))
    .map((recorrencia) => ({
      conta: recorrencia.conta,
      descricao: recorrencia.descricao,
      valorEstimadoCentavos: recorrencia.valorEstimadoCentavos,
      diaPrevisto: obterDiaDoMes(resolverDataRelativa(recorrencia.data, referencia)),
    }));

  return { contas, faturas, transacoes, recorrencias };
}

/**
 * O que a fonte de dados entrega para uma conexão: o cenário do espaço, se houver, senão a carga
 * padrão da instituição; só as contas dos tipos que os escopos permitem, e o que pende delas; datas
 * resolvidas a partir da referência; transações com data até `hoje`.
 */
export function obterCargaDaInstituicao(pedido: PedidoDeCarga): CargaResolvida {
  const cenario = obterCenario(pedido.instituicaoId, pedido.espacoId);
  const conteudo = cenario ?? obterArquivoDaInstituicao(pedido.instituicaoId).cargaPadrao;
  return {
    instituicaoId: pedido.instituicaoId,
    origem: cenario ? 'CENARIO' : 'PADRAO',
    ...resolverConteudo(
      conteudo,
      pedido.escopos,
      pedido.referencia,
      pedido.hoje ?? pedido.referencia,
    ),
  };
}

/**
 * Transações que uma sincronização feita em `hoje` encontra na carga de uma conexão criada em
 * `referencia` (ADR-12). O upsert por `(conta_id, id_externo)` descarta as que já existem.
 */
export function listarTransacoesParaSincronizar(
  pedido: PedidoDeCarga & { hoje: Data },
): TransacaoResolvida[] {
  return obterCargaDaInstituicao(pedido).transacoes;
}
