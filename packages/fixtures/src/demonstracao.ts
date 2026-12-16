import {
  calcularExpiracaoConexao,
  categorizarDescricao,
  normalizarEscopos,
  obterHoje,
  obterMes,
  somarDiasAoInstante,
  type Data,
  type Escopo,
  type EstadoAlertas,
  type Instante,
  type Mes,
  type PrazoMeses,
  type RegraEntrada,
  type StatusConexao,
  type StatusFatura,
  type TipoConta,
  type TipoTransacao,
} from '@norte/domain';
import {
  CATEGORIA_OUTROS_ID,
  CATEGORIAS,
  INSTITUICAO_IDS,
  INSTITUICOES,
  REGRAS_CATEGORIZACAO,
  type CategoriaCatalogo,
  type InstituicaoCatalogo,
} from './catalogo.js';
import {
  ARQUIVOS_INSTITUICAO,
  obterCargaDaInstituicao,
  type CargaResolvida,
} from './resolver-datas.js';
import {
  ENVELOPES_DE_CENARIO,
  ESPACO_IDS,
  ESPACOS,
  MEMBROS,
  USUARIO_IDS,
  USUARIOS,
  type EspacoDemonstracao,
  type MembroDemonstracao,
  type UsuarioDemonstracao,
} from './usuarios.js';

/** Conexão de um cenário, antes de ganhar id e datas. */
export interface ConexaoDeCenario {
  espacoId: string;
  usuarioId: string;
  instituicaoId: string;
  escopos: Escopo[];
  prazoMeses: PrazoMeses | null;
  /** Quando o cenário fixa a expiração, em dias a partir do dia de referência. */
  expiraEmDiasAPartirDeHoje: number | null;
}

export interface ConexaoDemonstracao {
  id: string;
  espacoId: string;
  usuarioId: string;
  instituicaoId: string;
  escopos: Escopo[];
  status: StatusConexao;
  consentidoEm: string;
  expiraEm: string;
  ultimaSincEm: string | null;
}

export interface ContaDemonstracao {
  id: string;
  conexaoId: string;
  tipo: TipoConta;
  apelido: string;
  saldoCentavos: number;
  limiteCentavos: number | null;
  diaFechamento: number | null;
  diaVencimento: number | null;
}

export interface FaturaDemonstracao {
  id: string;
  contaId: string;
  fechamento: Data;
  vencimento: Data;
  valorParcialCentavos: number;
  status: StatusFatura;
}

export interface TransacaoDemonstracao {
  id: string;
  contaId: string;
  categoriaId: string;
  faturaId: string | null;
  data: Data;
  descricao: string;
  valorCentavos: number;
  tipo: TipoTransacao;
  parcelaAtual: number | null;
  parcelasTotal: number | null;
  compraId: string | null;
  idExterno: string;
  categoriaManual: boolean;
}

export interface RecorrenciaDemonstracao {
  id: string;
  espacoId: string;
  contaId: string;
  descricao: string;
  valorEstimadoCentavos: number;
  diaPrevisto: number;
}

export interface EnvelopeDemonstracao {
  id: string;
  espacoId: string;
  categoriaId: string;
  mes: Mes;
  limiteCentavos: number;
}

/** Linhas que uma conexão nova grava: contas, faturas, transações e recorrências, já com ids. */
export interface DadosDaConexao {
  contas: ContaDemonstracao[];
  faturas: FaturaDemonstracao[];
  transacoes: TransacaoDemonstracao[];
  recorrencias: RecorrenciaDemonstracao[];
}

/** Estado inicial inteiro da demonstração, no formato das tabelas, com valores em centavos. */
export interface EstadoDemonstracao extends DadosDaConexao {
  hoje: Data;
  instituicoes: readonly InstituicaoCatalogo[];
  categorias: readonly CategoriaCatalogo[];
  regras: readonly RegraEntrada[];
  usuarios: readonly UsuarioDemonstracao[];
  espacos: readonly EspacoDemonstracao[];
  membros: readonly MembroDemonstracao[];
  conexoes: ConexaoDemonstracao[];
  envelopes: EnvelopeDemonstracao[];
}

export function listarConexoesDeDemonstracao(): ConexaoDeCenario[] {
  return ARQUIVOS_INSTITUICAO.flatMap((arquivo) =>
    arquivo.cenarios.map((cenario) => ({
      espacoId: ESPACO_IDS[cenario.espaco],
      usuarioId: USUARIO_IDS[cenario.consentidoPor],
      instituicaoId: INSTITUICAO_IDS[arquivo.instituicao],
      escopos: normalizarEscopos(cenario.escopos),
      prazoMeses: cenario.prazoMeses ?? null,
      expiraEmDiasAPartirDeHoje: cenario.expiraEm?.diasAPartirDeHoje ?? null,
    })),
  );
}

/**
 * Dá ids às linhas de uma carga resolvida e categoriza as transações pela R7, com as regras
 * recebidas. É o que o seed, o `POST /conexoes` do MSW e a demonstração gravam.
 */
export function montarDadosDaConexao(entrada: {
  conexaoId: string;
  espacoId: string;
  carga: CargaResolvida;
  regras: readonly RegraEntrada[];
  gerarId: () => string;
}): DadosDaConexao {
  const { carga, gerarId } = entrada;
  const contaIds = new Map(carga.contas.map((conta) => [conta.chave, gerarId()]));
  const faturaIds = new Map(
    carga.faturas.map((fatura) => [`${fatura.conta}:${fatura.chave}`, gerarId()]),
  );
  const obterId = (ids: Map<string, string>, chave: string): string => {
    const id = ids.get(chave);
    if (!id) {
      throw new Error(`Referência fora da carga: ${chave}`);
    }
    return id;
  };
  const obterContaId = (chave: string): string => obterId(contaIds, chave);

  return {
    contas: carga.contas.map((conta) => ({
      id: obterContaId(conta.chave),
      conexaoId: entrada.conexaoId,
      tipo: conta.tipo,
      apelido: conta.apelido,
      saldoCentavos: conta.saldoCentavos,
      limiteCentavos: conta.limiteCentavos,
      diaFechamento: conta.diaFechamento,
      diaVencimento: conta.diaVencimento,
    })),
    faturas: carga.faturas.map((fatura) => ({
      id: obterId(faturaIds, `${fatura.conta}:${fatura.chave}`),
      contaId: obterContaId(fatura.conta),
      fechamento: fatura.fechamento,
      vencimento: fatura.vencimento,
      valorParcialCentavos: fatura.valorParcialCentavos,
      status: fatura.status,
    })),
    transacoes: carga.transacoes.map((transacao) => ({
      id: gerarId(),
      contaId: obterContaId(transacao.conta),
      categoriaId: categorizarDescricao(transacao.descricao, entrada.regras, CATEGORIA_OUTROS_ID),
      faturaId: transacao.fatura
        ? obterId(faturaIds, `${transacao.conta}:${transacao.fatura}`)
        : null,
      data: transacao.data,
      descricao: transacao.descricao,
      valorCentavos: transacao.valorCentavos,
      tipo: transacao.tipo,
      parcelaAtual: transacao.parcelaAtual,
      parcelasTotal: transacao.parcelasTotal,
      compraId: transacao.compraId,
      idExterno: transacao.idExterno,
      categoriaManual: false,
    })),
    recorrencias: carga.recorrencias.map((recorrencia) => ({
      id: gerarId(),
      espacoId: entrada.espacoId,
      contaId: obterContaId(recorrencia.conta),
      descricao: recorrencia.descricao,
      valorEstimadoCentavos: recorrencia.valorEstimadoCentavos,
      diaPrevisto: recorrencia.diaPrevisto,
    })),
  };
}

/**
 * Sincronização (ADR-12): as transações da carga que ainda não existem na conexão, ligadas às
 * contas e faturas já gravadas e categorizadas pela R7. Contas e faturas não têm identificador
 * externo, então a conta é reencontrada pelo apelido dentro da conexão e a fatura pelo par conta e
 * vencimento. As transações que já existem ficam de fora, e com elas a categoria manual.
 */
export function montarTransacoesDaSincronizacao(entrada: {
  carga: CargaResolvida;
  contas: readonly { id: string; apelido: string }[];
  faturas: readonly { id: string; contaId: string; vencimento: Data }[];
  existentes: readonly { contaId: string; idExterno: string }[];
  regras: readonly RegraEntrada[];
  gerarId: () => string;
}): TransacaoDemonstracao[] {
  const { carga } = entrada;
  const contaPorApelido = new Map(entrada.contas.map((conta) => [conta.apelido, conta.id]));
  const contaIds = new Map<string, string>();
  for (const conta of carga.contas) {
    const id = contaPorApelido.get(conta.apelido);
    if (id) {
      contaIds.set(conta.chave, id);
    }
  }
  const faturaIds = new Map<string, string>();
  for (const fatura of carga.faturas) {
    const contaId = contaIds.get(fatura.conta);
    const gravada = entrada.faturas.find(
      (item) => item.contaId === contaId && item.vencimento === fatura.vencimento,
    );
    if (gravada) {
      faturaIds.set(`${fatura.conta}:${fatura.chave}`, gravada.id);
    }
  }
  const existentes = new Set(
    entrada.existentes.map((transacao) => `${transacao.contaId}:${transacao.idExterno}`),
  );

  return carga.transacoes.flatMap((transacao) => {
    const contaId = contaIds.get(transacao.conta);
    if (!contaId || existentes.has(`${contaId}:${transacao.idExterno}`)) {
      return [];
    }
    return [
      {
        id: entrada.gerarId(),
        contaId,
        categoriaId: categorizarDescricao(transacao.descricao, entrada.regras, CATEGORIA_OUTROS_ID),
        faturaId: transacao.fatura
          ? (faturaIds.get(`${transacao.conta}:${transacao.fatura}`) ?? null)
          : null,
        data: transacao.data,
        descricao: transacao.descricao,
        valorCentavos: transacao.valorCentavos,
        tipo: transacao.tipo,
        parcelaAtual: transacao.parcelaAtual,
        parcelasTotal: transacao.parcelasTotal,
        compraId: transacao.compraId,
        idExterno: transacao.idExterno,
        categoriaManual: false,
      },
    ];
  });
}

function calcularExpiracaoDoCenario(conexao: ConexaoDeCenario, agora: Instante): string {
  if (conexao.expiraEmDiasAPartirDeHoje !== null) {
    return somarDiasAoInstante(agora, conexao.expiraEmDiasAPartirDeHoje);
  }
  if (conexao.prazoMeses === null) {
    throw new Error(`Cenário sem prazo nem expiração: ${conexao.instituicaoId}`);
  }
  return calcularExpiracaoConexao(agora, conexao.prazoMeses);
}

/**
 * Estado inicial dos três espaços de demonstração, com `agora` como instante do consentimento e
 * da sincronização, e o dia dele em São Paulo como referência das datas. `gerarId` dá os ids das
 * conexões, contas, faturas, transações e recorrências; usuários, espaços, categorias, regras,
 * instituições e envelopes já têm ids fixos. Os alertas ficam para o recálculo do domínio.
 */
export function montarEstadoDeDemonstracao(entrada: {
  agora: Instante;
  gerarId: () => string;
}): EstadoDemonstracao {
  const hoje = obterHoje(entrada.agora);
  const consentidoEm = new Date(entrada.agora).toISOString();
  const estado: EstadoDemonstracao = {
    hoje,
    instituicoes: INSTITUICOES,
    categorias: CATEGORIAS,
    regras: REGRAS_CATEGORIZACAO,
    usuarios: USUARIOS,
    espacos: ESPACOS,
    membros: MEMBROS,
    conexoes: [],
    contas: [],
    faturas: [],
    transacoes: [],
    recorrencias: [],
    envelopes: ENVELOPES_DE_CENARIO.map((envelope) => ({ ...envelope, mes: obterMes(hoje) })),
  };

  for (const conexao of listarConexoesDeDemonstracao()) {
    const conexaoId = entrada.gerarId();
    estado.conexoes.push({
      id: conexaoId,
      espacoId: conexao.espacoId,
      usuarioId: conexao.usuarioId,
      instituicaoId: conexao.instituicaoId,
      escopos: conexao.escopos,
      status: 'ATIVA',
      consentidoEm,
      expiraEm: calcularExpiracaoDoCenario(conexao, entrada.agora),
      ultimaSincEm: consentidoEm,
    });
    const dados = montarDadosDaConexao({
      conexaoId,
      espacoId: conexao.espacoId,
      carga: obterCargaDaInstituicao({
        instituicaoId: conexao.instituicaoId,
        espacoId: conexao.espacoId,
        escopos: conexao.escopos,
        referencia: hoje,
      }),
      regras: REGRAS_CATEGORIZACAO,
      gerarId: entrada.gerarId,
    });
    estado.contas.push(...dados.contas);
    estado.faturas.push(...dados.faturas);
    estado.transacoes.push(...dados.transacoes);
    estado.recorrencias.push(...dados.recorrencias);
  }
  return estado;
}

/**
 * Junta as linhas de um espaço nas entradas que as funções do domínio recebem: contas com a
 * instituição, faturas com o apelido do cartão, envelopes com o nome da categoria. Os nomes vêm
 * do catálogo do próprio estado quando ele traz um, como o do modo demonstração, que o
 * administrador pode alterar; sem ele, do catálogo da carga.
 */
export function extrairEstadoFinanceiro(
  estado: Pick<
    EstadoDemonstracao,
    'conexoes' | 'contas' | 'faturas' | 'transacoes' | 'recorrencias' | 'envelopes'
  > &
    Partial<{
      instituicoes: readonly { id: string; nome: string }[];
      categorias: readonly { id: string; nome: string }[];
    }>,
  espacoId: string,
): EstadoAlertas {
  const nomeDaInstituicao = (id: string): string =>
    (estado.instituicoes ?? INSTITUICOES).find((instituicao) => instituicao.id === id)?.nome ?? '';
  const nomeDaCategoria = (id: string): string =>
    (estado.categorias ?? CATEGORIAS).find((categoria) => categoria.id === id)?.nome ?? '';
  const conexoes = new Map(
    estado.conexoes
      .filter((conexao) => conexao.espacoId === espacoId)
      .map((conexao) => [conexao.id, conexao]),
  );
  const contas = estado.contas.filter((conta) => conexoes.has(conta.conexaoId));
  const contasPorId = new Map(contas.map((conta) => [conta.id, conta]));

  return {
    contas: contas.map((conta) => {
      const instituicaoId = conexoes.get(conta.conexaoId)?.instituicaoId ?? '';
      return {
        id: conta.id,
        tipo: conta.tipo,
        apelido: conta.apelido,
        saldoCentavos: conta.saldoCentavos,
        limiteCentavos: conta.limiteCentavos,
        instituicaoId,
        instituicao: nomeDaInstituicao(instituicaoId),
      };
    }),
    faturas: estado.faturas
      .filter((fatura) => contasPorId.has(fatura.contaId))
      .map((fatura) => ({
        id: fatura.id,
        contaId: fatura.contaId,
        apelidoConta: contasPorId.get(fatura.contaId)?.apelido ?? '',
        vencimento: fatura.vencimento,
        valorParcialCentavos: fatura.valorParcialCentavos,
        status: fatura.status,
      })),
    transacoes: estado.transacoes
      .filter((transacao) => contasPorId.has(transacao.contaId))
      .map((transacao) => ({
        id: transacao.id,
        contaId: transacao.contaId,
        categoriaId: transacao.categoriaId,
        data: transacao.data,
        descricao: transacao.descricao,
        valorCentavos: transacao.valorCentavos,
        tipo: transacao.tipo,
        parcelaAtual: transacao.parcelaAtual,
        parcelasTotal: transacao.parcelasTotal,
        compraId: transacao.compraId,
      })),
    recorrencias: estado.recorrencias
      .filter((recorrencia) => recorrencia.espacoId === espacoId)
      .map((recorrencia) => ({
        id: recorrencia.id,
        contaId: recorrencia.contaId,
        descricao: recorrencia.descricao,
        valorEstimadoCentavos: recorrencia.valorEstimadoCentavos,
        diaPrevisto: recorrencia.diaPrevisto,
      })),
    envelopes: estado.envelopes
      .filter((envelope) => envelope.espacoId === espacoId)
      .map((envelope) => ({
        id: envelope.id,
        categoriaId: envelope.categoriaId,
        categoria: nomeDaCategoria(envelope.categoriaId),
        mes: envelope.mes,
        limiteCentavos: envelope.limiteCentavos,
      })),
  };
}
