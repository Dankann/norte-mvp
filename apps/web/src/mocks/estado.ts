import {
  calcularAlertas,
  ordenarContas,
  ordenarEnvelopes,
  type AcaoAuditoria,
  type AlertaResposta,
  type CategoriaResposta,
  type ConexaoResposta,
  type ContaResposta,
  type Data,
  type EstadoAlertas,
  type InstituicaoResposta,
  type PapelEspaco,
  type PapelSistema,
  type Plano,
  type RegraEntrada,
  type StatusConvite,
  type StatusUsuario,
  type TransacaoResposta,
} from '@norte/domain';
import {
  extrairEstadoFinanceiro,
  montarEstadoDeDemonstracao,
  type ConexaoDemonstracao,
  type ContaDemonstracao,
  type EnvelopeDemonstracao,
  type FaturaDemonstracao,
  type RecorrenciaDemonstracao,
  type TransacaoDemonstracao,
} from '@norte/fixtures';

export interface UsuarioMemoria {
  id: string;
  nome: string;
  email: string;
  papelSistema: PapelSistema;
  status: StatusUsuario;
  /** Só existe na memória da aba: a senha de demonstração ou a de quem se cadastrou. */
  senha: string;
  criadoEm: string;
}

export interface EspacoMemoria {
  id: string;
  nome: string;
  plano: Plano;
  criadoEm: string;
}

export interface MembroMemoria {
  espacoId: string;
  usuarioId: string;
  papel: PapelEspaco;
}

export interface AlertaMemoria extends AlertaResposta {
  espacoId: string;
}

export interface ConviteMemoria {
  id: string;
  espacoId: string;
  email: string;
  token: string;
  status: StatusConvite;
  expiraEm: string;
}

export interface RegistroAuditoriaMemoria {
  id: string;
  espacoId: string;
  usuarioId: string | null;
  acao: AcaoAuditoria;
  detalhe: string | null;
  criadoEm: string;
}

/** As tabelas do modo demonstração, na memória da aba. */
export interface EstadoMemoria {
  instituicoes: InstituicaoResposta[];
  categorias: CategoriaResposta[];
  regras: RegraEntrada[];
  usuarios: UsuarioMemoria[];
  espacos: EspacoMemoria[];
  membros: MembroMemoria[];
  conexoes: ConexaoDemonstracao[];
  contas: ContaDemonstracao[];
  faturas: FaturaDemonstracao[];
  transacoes: TransacaoDemonstracao[];
  recorrencias: RecorrenciaDemonstracao[];
  envelopes: EnvelopeDemonstracao[];
  alertas: AlertaMemoria[];
  convites: ConviteMemoria[];
  auditoria: RegistroAuditoriaMemoria[];
}

export interface GeradoresDeId {
  /** Conexões e o que vem da carga: contas, faturas, transações e recorrências. */
  gerarId: () => string;
  /** Linhas que o banco numera sozinho: alertas, auditoria, convites, usuários, espaços e catálogo. */
  gerarIdRegistro: () => string;
}

/** Carga inicial: a mesma do seed, com `agora` como instante do consentimento e dos registros. */
export function criarEstadoMemoria(agora: Date, geradores: GeradoresDeId): EstadoMemoria {
  const carga = montarEstadoDeDemonstracao({ agora, gerarId: geradores.gerarId });
  const criadoEm = agora.toISOString();
  return {
    instituicoes: carga.instituicoes.map(({ id, nome, tipo, ativa }) => ({
      id,
      nome,
      tipo,
      ativa,
    })),
    categorias: carga.categorias.map(({ id, nome }) => ({ id, nome })),
    regras: carga.regras.map((regra) => ({ ...regra })),
    usuarios: carga.usuarios.map((usuario) => ({
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      papelSistema: usuario.papelSistema,
      status: 'ATIVO',
      senha: usuario.senhaDemonstracao,
      criadoEm,
    })),
    espacos: carga.espacos.map(({ id, nome, plano }) => ({ id, nome, plano, criadoEm })),
    membros: carga.membros.map((membro) => ({ ...membro })),
    conexoes: carga.conexoes,
    contas: carga.contas,
    faturas: carga.faturas,
    transacoes: carga.transacoes,
    recorrencias: carga.recorrencias,
    envelopes: carga.envelopes,
    alertas: [],
    convites: [],
    auditoria: [],
  };
}

function compararIds(a: { id: string }, b: { id: string }): number {
  return a.id.localeCompare(b.id);
}

/**
 * O estado de um espaço nas entradas do domínio, na mesma ordem em que a API as lê do banco, para
 * que os empates dos cálculos saiam iguais nos dois modos.
 */
export function lerEstadoFinanceiro(estado: EstadoMemoria, espacoId: string): EstadoAlertas {
  const financeiro = extrairEstadoFinanceiro(estado, espacoId);
  return {
    contas: ordenarContas(financeiro.contas),
    faturas: [...financeiro.faturas].sort(
      (a, b) => a.vencimento.localeCompare(b.vencimento) || compararIds(a, b),
    ),
    transacoes: [...financeiro.transacoes].sort(
      (a, b) => b.data.localeCompare(a.data) || compararIds(a, b),
    ),
    recorrencias: [...financeiro.recorrencias].sort(
      (a, b) => a.diaPrevisto - b.diaPrevisto || compararIds(a, b),
    ),
    envelopes: ordenarEnvelopes(financeiro.envelopes),
  };
}

/**
 * Recálculo dos alertas de um espaço (ADR-11): grava por chave o que o domínio calcula. Um alerta
 * novo nasce não lido; um existente recebe só a mensagem nova. Nada é apagado aqui.
 */
export function recalcularAlertas(
  estado: EstadoMemoria,
  espacoId: string,
  hoje: Data,
  agora: Date,
  gerarIdRegistro: () => string,
): void {
  for (const calculado of calcularAlertas(lerEstadoFinanceiro(estado, espacoId), hoje)) {
    const existente = estado.alertas.find(
      (alerta) => alerta.espacoId === espacoId && alerta.chave === calculado.chave,
    );
    if (existente) {
      existente.mensagem = calculado.mensagem;
    } else {
      estado.alertas.push({
        id: gerarIdRegistro(),
        espacoId,
        tipo: calculado.tipo,
        chave: calculado.chave,
        mensagem: calculado.mensagem,
        lido: false,
        criadoEm: agora.toISOString(),
      });
    }
  }
}

export function obterInstituicao(
  estado: EstadoMemoria,
  id: string,
): InstituicaoResposta | undefined {
  return estado.instituicoes.find((instituicao) => instituicao.id === id);
}

export function obterCategoria(estado: EstadoMemoria, id: string): CategoriaResposta | undefined {
  return estado.categorias.find((categoria) => categoria.id === id);
}

export function obterUsuario(estado: EstadoMemoria, id: string): UsuarioMemoria | undefined {
  return estado.usuarios.find((usuario) => usuario.id === id);
}

export function obterMembro(estado: EstadoMemoria, usuarioId: string): MembroMemoria | undefined {
  return estado.membros.find((membro) => membro.usuarioId === usuarioId);
}

export function listarMembros(estado: EstadoMemoria, espacoId: string) {
  return estado.membros
    .filter((membro) => membro.espacoId === espacoId)
    .map((membro) => {
      const usuario = obterUsuario(estado, membro.usuarioId);
      return {
        usuarioId: membro.usuarioId,
        papel: membro.papel,
        nome: usuario?.nome ?? '',
        email: usuario?.email ?? '',
      };
    });
}

export function montarConexaoResposta(
  estado: EstadoMemoria,
  conexao: ConexaoDemonstracao,
): ConexaoResposta {
  const instituicao = obterInstituicao(estado, conexao.instituicaoId);
  return {
    id: conexao.id,
    instituicaoId: conexao.instituicaoId,
    instituicao: instituicao?.nome ?? '',
    tipoInstituicao: instituicao?.tipo ?? 'BANCO',
    usuarioId: conexao.usuarioId,
    usuario: obterUsuario(estado, conexao.usuarioId)?.nome ?? '',
    escopos: [...conexao.escopos],
    status: conexao.status,
    consentidoEm: conexao.consentidoEm,
    expiraEm: conexao.expiraEm,
    ultimaSincEm: conexao.ultimaSincEm,
  };
}

export function listarConexoesDoEspaco(
  estado: EstadoMemoria,
  espacoId: string,
): ConexaoDemonstracao[] {
  return estado.conexoes.filter((conexao) => conexao.espacoId === espacoId);
}

function obterConexaoDaConta(
  estado: EstadoMemoria,
  conta: ContaDemonstracao,
): ConexaoDemonstracao | undefined {
  return estado.conexoes.find((conexao) => conexao.id === conta.conexaoId);
}

export function listarContasDoEspaco(estado: EstadoMemoria, espacoId: string): ContaDemonstracao[] {
  return estado.contas.filter((conta) => obterConexaoDaConta(estado, conta)?.espacoId === espacoId);
}

export function montarContaResposta(
  estado: EstadoMemoria,
  conta: ContaDemonstracao,
): ContaResposta {
  const instituicaoId = obterConexaoDaConta(estado, conta)?.instituicaoId ?? '';
  return {
    id: conta.id,
    conexaoId: conta.conexaoId,
    instituicaoId,
    instituicao: obterInstituicao(estado, instituicaoId)?.nome ?? '',
    tipo: conta.tipo,
    apelido: conta.apelido,
    saldoCentavos: conta.saldoCentavos,
    limiteCentavos: conta.limiteCentavos,
    diaFechamento: conta.diaFechamento,
    diaVencimento: conta.diaVencimento,
  };
}

/** Transações do espaço, com os nomes de exibição, na ordem em que estão gravadas. */
export function listarTransacoesDoEspaco(
  estado: EstadoMemoria,
  espacoId: string,
): TransacaoResposta[] {
  const contas = new Map(
    listarContasDoEspaco(estado, espacoId).map((conta) => [
      conta.id,
      montarContaResposta(estado, conta),
    ]),
  );
  return estado.transacoes.flatMap((transacao) => {
    const conta = contas.get(transacao.contaId);
    return conta ? [montarTransacaoResposta(estado, transacao, conta)] : [];
  });
}

function montarTransacaoResposta(
  estado: EstadoMemoria,
  transacao: TransacaoDemonstracao,
  conta: ContaResposta,
): TransacaoResposta {
  return {
    id: transacao.id,
    contaId: transacao.contaId,
    conta: conta.apelido,
    instituicaoId: conta.instituicaoId,
    instituicao: conta.instituicao,
    categoriaId: transacao.categoriaId,
    categoria: obterCategoria(estado, transacao.categoriaId)?.nome ?? null,
    faturaId: transacao.faturaId,
    compraId: transacao.compraId,
    idExterno: transacao.idExterno,
    data: transacao.data,
    descricao: transacao.descricao,
    valorCentavos: transacao.valorCentavos,
    tipo: transacao.tipo,
    parcelaAtual: transacao.parcelaAtual,
    parcelasTotal: transacao.parcelasTotal,
    categoriaManual: transacao.categoriaManual,
  };
}

/** Grava um registro da trilha de auditoria (R12). */
export function registrarAuditoria(
  estado: EstadoMemoria,
  registro: Omit<RegistroAuditoriaMemoria, 'id' | 'criadoEm'>,
  agora: Date,
  gerarIdRegistro: () => string,
): void {
  estado.auditoria.push({ id: gerarIdRegistro(), criadoEm: agora.toISOString(), ...registro });
}
