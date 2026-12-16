// Banco em memória que substitui os repositories do Prisma nos testes HTTP da API. Fica fora do
// build (tsconfig.build.json). Cada método reproduz o `where`, o `orderBy` e o formato de retorno
// do repository real, com as tabelas guardadas como o banco guarda: valores em centavos, datas em
// texto ISO e escopos serializados.
import {
  lerEscopos,
  normalizarEmail,
  ordenarConexoes,
  ordenarContas,
  ordenarConvites,
  ordenarEnvelopes,
  ordenarPorNome,
  serializarEscopos,
  type AcaoAuditoria,
  type AlertaResposta,
  type CategoriaResposta,
  type ConexaoResposta,
  type ContaResposta,
  type Data,
  type EnvelopeEntrada,
  type InstituicaoResposta,
  type MeResposta,
  type PapelEspaco,
  type PapelSistema,
  type Plano,
  type RegraCategorizacaoResposta,
  type RegraEntrada,
  type StatusConexao,
  type StatusConvite,
  type StatusFatura,
  type StatusUsuario,
  type TipoAlerta,
  type TipoConta,
  type TipoTransacao,
  type UsuarioAdminResposta,
} from '@norte/domain';
import type { EstadoDemonstracao } from '@norte/fixtures';
import { AdminRepository } from '../admin/admin.repository.js';
import { AlertaRepository } from '../alertas/alerta.repository.js';
import { SenhaService } from '../auth/senha.service.js';
import { UsuarioRepository } from '../auth/usuario.repository.js';
import { CatalogoRepository } from '../catalogo/catalogo.repository.js';
import { RecorrenciaRepository } from '../comprometido/recorrencia.repository.js';
import { ConexaoRepository } from '../conexoes/conexao.repository.js';
import { ContaRepository } from '../contas/conta.repository.js';
import { FaturaRepository } from '../contas/fatura.repository.js';
import { EnvelopeRepository } from '../envelopes/envelope.repository.js';
import { ConviteRepository } from '../espaco/convite.repository.js';
import { EspacoRepository } from '../espaco/espaco.repository.js';
import { Prisma } from '../generated/prisma/client.js';
import { AuditoriaRepository } from '../privacidade/auditoria.repository.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TransacaoBanco, type ClienteBanco } from '../prisma/transacao-banco.js';
import { TransacaoRepository } from '../transacoes/transacao.repository.js';

interface UsuarioLinha {
  id: string;
  nome: string;
  email: string;
  senhaHash: string;
  papelSistema: PapelSistema;
  status: StatusUsuario;
  criadoEm: string;
}

interface EspacoLinha {
  id: string;
  nome: string;
  plano: Plano;
  criadoEm: string;
}

interface MembroLinha {
  espacoId: string;
  usuarioId: string;
  papel: PapelEspaco;
}

interface ConviteLinha {
  id: string;
  espacoId: string;
  email: string;
  token: string;
  status: StatusConvite;
  expiraEm: string;
}

interface InstituicaoLinha {
  id: string;
  nome: string;
  tipo: InstituicaoResposta['tipo'];
  ativa: boolean;
}

interface ConexaoLinha {
  id: string;
  espacoId: string;
  usuarioId: string;
  instituicaoId: string;
  escopos: string;
  status: StatusConexao;
  consentidoEm: string;
  expiraEm: string;
  ultimaSincEm: string | null;
}

interface ContaLinha {
  id: string;
  conexaoId: string;
  tipo: TipoConta;
  apelido: string;
  saldoCentavos: number;
  limiteCentavos: number | null;
  diaFechamento: number | null;
  diaVencimento: number | null;
}

interface FaturaLinha {
  id: string;
  contaId: string;
  fechamento: Data;
  vencimento: Data;
  valorParcialCentavos: number;
  status: StatusFatura;
}

interface TransacaoLinha {
  id: string;
  contaId: string;
  categoriaId: string | null;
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

interface RecorrenciaLinha {
  id: string;
  espacoId: string;
  contaId: string;
  descricao: string;
  valorEstimadoCentavos: number;
  diaPrevisto: number;
}

interface EnvelopeLinha {
  id: string;
  espacoId: string;
  categoriaId: string;
  mes: string;
  limiteCentavos: number;
}

interface AlertaLinha {
  id: string;
  espacoId: string;
  tipo: TipoAlerta;
  chave: string;
  mensagem: string;
  lido: boolean;
  criadoEm: string;
}

interface AuditoriaLinha {
  id: string;
  espacoId: string | null;
  usuarioId: string | null;
  acao: string;
  detalhe: string | null;
  criadoEm: string;
}

export interface OpcoesBancoMemoria {
  gerarIdRegistro: () => string;
  /** Instante gravado em `criadoEm` das linhas da carga; sem ele vale o dia de referência. */
  instante?: string;
}

type Contrato<T> = { [K in keyof T]: T[K] };

const CLIENTE_FALSO = {} as ClienteBanco;

/** Os repositories reais guardam o cliente do Prisma em um campo privado que o dublê não tem. */
function comoClasse<T>(repositorio: Contrato<T>): T {
  return repositorio as unknown as T;
}

function comparar(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function instante(valor: string): string {
  return new Date(valor).toISOString();
}

function erroPrisma(codigo: string): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError(`Erro ${codigo} simulado do banco em memória.`, {
    code: codigo,
    clientVersion: 'memoria',
  });
}

function exigir<T>(linha: T | undefined, descricao: string): T {
  if (linha === undefined) {
    throw new Error(`Linha obrigatória ausente: ${descricao}.`);
  }
  return linha;
}

function remover<T>(tabela: T[], sair: (linha: T) => boolean): number {
  const mantidas = tabela.filter((linha) => !sair(linha));
  const apagadas = tabela.length - mantidas.length;
  tabela.splice(0, tabela.length, ...mantidas);
  return apagadas;
}

export class BancoMemoria {
  readonly conexoes: ConexaoLinha[];
  readonly contas: ContaLinha[];
  readonly faturas: FaturaLinha[];
  readonly transacoes: TransacaoLinha[];
  readonly recorrencias: RecorrenciaLinha[];
  readonly envelopes: EnvelopeLinha[];
  readonly instituicoes: InstituicaoLinha[];
  readonly categorias: CategoriaResposta[];
  readonly regras: RegraEntrada[];
  readonly usuarios: UsuarioLinha[];
  readonly espacos: EspacoLinha[];
  readonly membros: MembroLinha[];
  readonly alertas: AlertaLinha[] = [];
  readonly convites: ConviteLinha[] = [];
  readonly auditoria: AuditoriaLinha[] = [];

  private readonly gerarIdRegistro: () => string;

  constructor(estado: EstadoDemonstracao, opcoes: OpcoesBancoMemoria) {
    this.gerarIdRegistro = opcoes.gerarIdRegistro;
    const criadoEm = opcoes.instante ?? `${estado.hoje}T00:00:00.000Z`;
    this.instituicoes = estado.instituicoes.map(({ id, nome, tipo, ativa }) => ({
      id,
      nome,
      tipo,
      ativa,
    }));
    this.categorias = estado.categorias.map(({ id, nome }) => ({ id, nome }));
    this.regras = estado.regras.map((regra) => ({ ...regra }));
    this.usuarios = estado.usuarios.map((usuario) => ({
      id: usuario.id,
      nome: usuario.nome,
      email: normalizarEmail(usuario.email),
      senhaHash: `hash:${usuario.senhaDemonstracao}`,
      papelSistema: usuario.papelSistema,
      status: 'ATIVO',
      criadoEm,
    }));
    this.espacos = estado.espacos.map(({ id, nome, plano }) => ({ id, nome, plano, criadoEm }));
    this.membros = estado.membros.map((membro) => ({ ...membro }));
    this.conexoes = estado.conexoes.map((conexao) => ({
      ...conexao,
      escopos: serializarEscopos(conexao.escopos),
      consentidoEm: instante(conexao.consentidoEm),
      expiraEm: instante(conexao.expiraEm),
      ultimaSincEm: conexao.ultimaSincEm === null ? null : instante(conexao.ultimaSincEm),
    }));
    this.contas = estado.contas.map((conta) => ({ ...conta }));
    this.faturas = estado.faturas.map((fatura) => ({ ...fatura }));
    this.transacoes = estado.transacoes.map((transacao) => ({ ...transacao }));
    this.recorrencias = estado.recorrencias.map((recorrencia) => ({ ...recorrencia }));
    this.envelopes = estado.envelopes.map((envelope) => ({ ...envelope }));
  }

  private agora(): string {
    return new Date().toISOString();
  }

  private nomeDaInstituicao(instituicaoId: string): InstituicaoLinha {
    return exigir(
      this.instituicoes.find((instituicao) => instituicao.id === instituicaoId),
      `instituição ${instituicaoId}`,
    );
  }

  private nomeDaCategoria(categoriaId: string): string {
    return exigir(
      this.categorias.find((categoria) => categoria.id === categoriaId),
      `categoria ${categoriaId}`,
    ).nome;
  }

  private nomeDoUsuario(usuarioId: string): string {
    return exigir(
      this.usuarios.find((usuario) => usuario.id === usuarioId),
      `usuário ${usuarioId}`,
    ).nome;
  }

  private conexaoDaConta(conta: ContaLinha): ConexaoLinha {
    return exigir(
      this.conexoes.find((conexao) => conexao.id === conta.conexaoId),
      `conexão ${conta.conexaoId}`,
    );
  }

  private contaDoEspaco(contaId: string, espacoId: string): ContaLinha | undefined {
    const conta = this.contas.find((candidata) => candidata.id === contaId);
    const conexao = conta && this.conexoes.find((candidata) => candidata.id === conta.conexaoId);
    return conexao?.espacoId === espacoId ? conta : undefined;
  }

  private contasDoEspaco(espacoId: string): ContaLinha[] {
    return this.contas.filter((conta) => this.contaDoEspaco(conta.id, espacoId) !== undefined);
  }

  private contasDaConexao(espacoId: string, conexaoId: string): ContaLinha[] {
    return this.contasDoEspaco(espacoId).filter((conta) => conta.conexaoId === conexaoId);
  }

  private converterConexao(conexao: ConexaoLinha): ConexaoResposta {
    const instituicao = this.nomeDaInstituicao(conexao.instituicaoId);
    return {
      id: conexao.id,
      instituicaoId: conexao.instituicaoId,
      instituicao: instituicao.nome,
      tipoInstituicao: instituicao.tipo,
      usuarioId: conexao.usuarioId,
      usuario: this.nomeDoUsuario(conexao.usuarioId),
      escopos: lerEscopos(conexao.escopos),
      status: conexao.status,
      consentidoEm: conexao.consentidoEm,
      expiraEm: conexao.expiraEm,
      ultimaSincEm: conexao.ultimaSincEm,
    };
  }

  private converterConta(conta: ContaLinha): ContaResposta {
    const conexao = this.conexaoDaConta(conta);
    return {
      id: conta.id,
      conexaoId: conta.conexaoId,
      instituicaoId: conexao.instituicaoId,
      instituicao: this.nomeDaInstituicao(conexao.instituicaoId).nome,
      tipo: conta.tipo,
      apelido: conta.apelido,
      saldoCentavos: conta.saldoCentavos,
      limiteCentavos: conta.limiteCentavos,
      diaFechamento: conta.diaFechamento,
      diaVencimento: conta.diaVencimento,
    };
  }

  private converterTransacao(transacao: TransacaoLinha) {
    const conta = exigir(
      this.contas.find((candidata) => candidata.id === transacao.contaId),
      `conta ${transacao.contaId}`,
    );
    const conexao = this.conexaoDaConta(conta);
    return {
      id: transacao.id,
      contaId: transacao.contaId,
      categoriaId: transacao.categoriaId,
      faturaId: transacao.faturaId,
      compraId: transacao.compraId,
      idExterno: transacao.idExterno,
      descricao: transacao.descricao,
      tipo: transacao.tipo,
      parcelaAtual: transacao.parcelaAtual,
      parcelasTotal: transacao.parcelasTotal,
      categoriaManual: transacao.categoriaManual,
      conta: conta.apelido,
      instituicaoId: conexao.instituicaoId,
      instituicao: this.nomeDaInstituicao(conexao.instituicaoId).nome,
      categoria:
        transacao.categoriaId === null ? null : this.nomeDaCategoria(transacao.categoriaId),
      data: transacao.data,
      valorCentavos: transacao.valorCentavos,
    };
  }

  private transacoesDoEspaco(espacoId: string): TransacaoLinha[] {
    return this.transacoes.filter(
      (transacao) => this.contaDoEspaco(transacao.contaId, espacoId) !== undefined,
    );
  }

  private converterEnvelope(envelope: EnvelopeLinha): EnvelopeEntrada {
    return {
      id: envelope.id,
      categoriaId: envelope.categoriaId,
      categoria: this.nomeDaCategoria(envelope.categoriaId),
      mes: envelope.mes,
      limiteCentavos: envelope.limiteCentavos,
    };
  }

  private converterAlerta(alerta: AlertaLinha): AlertaResposta {
    return {
      id: alerta.id,
      tipo: alerta.tipo,
      chave: alerta.chave,
      mensagem: alerta.mensagem,
      lido: alerta.lido,
      criadoEm: alerta.criadoEm,
    };
  }

  private converterRegra(regra: RegraEntrada): RegraCategorizacaoResposta {
    return { ...regra, categoria: this.nomeDaCategoria(regra.categoriaId) };
  }

  private converterUsuarioAdmin(usuario: UsuarioLinha): UsuarioAdminResposta {
    const membro = this.membros.find((candidato) => candidato.usuarioId === usuario.id);
    const espaco = membro && this.espacos.find((candidato) => candidato.id === membro.espacoId);
    return {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      papelSistema: usuario.papelSistema,
      status: usuario.status,
      criadoEm: usuario.criadoEm,
      espacoId: espaco?.id ?? null,
      espaco: espaco?.nome ?? null,
      papelEspaco: membro?.papel ?? null,
      plano: espaco?.plano ?? null,
    };
  }

  private sessaoDoMembro(usuarioId: string): { espacoId: string; papel: PapelEspaco } | null {
    const membro = this.membros.find((candidato) => candidato.usuarioId === usuarioId);
    return membro ? { espacoId: membro.espacoId, papel: membro.papel } : null;
  }

  private inserirTransacoes(novas: readonly TransacaoLinha[]): void {
    const unicas = new Set(this.transacoes.map((t) => `${t.contaId}|${t.idExterno}`));
    const ids = new Set(this.transacoes.map((t) => t.id));
    for (const nova of novas) {
      const chave = `${nova.contaId}|${nova.idExterno}`;
      if (unicas.has(chave) || ids.has(nova.id)) {
        throw erroPrisma('P2002');
      }
      unicas.add(chave);
      ids.add(nova.id);
    }
    this.transacoes.push(...novas.map((nova) => ({ ...nova })));
  }

  private inserirComId<T extends { id: string }>(tabela: T[], linhas: readonly T[]): void {
    const ids = new Set(tabela.map((linha) => linha.id));
    for (const linha of linhas) {
      if (ids.has(linha.id)) {
        throw erroPrisma('P2002');
      }
      ids.add(linha.id);
    }
    tabela.push(...linhas.map((linha) => ({ ...linha })));
  }

  private criarEspaco(nome: string): EspacoLinha {
    const espaco: EspacoLinha = {
      id: this.gerarIdRegistro(),
      nome,
      plano: 'FREE',
      criadoEm: this.agora(),
    };
    this.espacos.push(espaco);
    return espaco;
  }

  private criarUsuario(novo: { nome: string; email: string; senhaHash: string }): UsuarioLinha {
    if (this.usuarios.some((usuario) => usuario.email === novo.email)) {
      throw erroPrisma('P2002');
    }
    const usuario: UsuarioLinha = {
      id: this.gerarIdRegistro(),
      nome: novo.nome,
      email: novo.email,
      senhaHash: novo.senhaHash,
      papelSistema: 'USUARIO',
      status: 'ATIVO',
      criadoEm: this.agora(),
    };
    this.usuarios.push(usuario);
    return usuario;
  }

  private criarMembro(membro: MembroLinha): void {
    if (this.membros.some((existente) => existente.usuarioId === membro.usuarioId)) {
      throw erroPrisma('P2002');
    }
    this.membros.push({ ...membro });
  }

  private criarCategoriaOuNulo(nome: string): CategoriaResposta | null {
    if (this.categorias.some((categoria) => categoria.nome === nome)) {
      return null;
    }
    const categoria = { id: this.gerarIdRegistro(), nome };
    this.categorias.push(categoria);
    return { ...categoria };
  }

  readonly conexaoRepository = comoClasse<ConexaoRepository>({
    listar: async (espacoId) =>
      ordenarConexoes(
        this.conexoes
          .filter((conexao) => conexao.espacoId === espacoId)
          .map((conexao) => this.converterConexao(conexao)),
      ),
    buscarPorId: async (espacoId, conexaoId) => {
      const conexao = this.conexoes.find((c) => c.id === conexaoId && c.espacoId === espacoId);
      return conexao ? this.converterConexao(conexao) : null;
    },
    listarConsentidasPorUsuario: async (usuarioId) =>
      this.conexoes
        .filter((conexao) => conexao.usuarioId === usuarioId)
        .map(({ id, espacoId }) => ({ id, espacoId })),
    criarComDados: async (espacoId, conexao, dados) => {
      const consentidoEm = instante(conexao.consentidoEm);
      this.inserirComId(this.conexoes, [
        {
          id: conexao.id,
          espacoId,
          usuarioId: conexao.usuarioId,
          instituicaoId: conexao.instituicaoId,
          escopos: serializarEscopos(conexao.escopos),
          status: 'ATIVA',
          consentidoEm,
          expiraEm: instante(conexao.expiraEm),
          ultimaSincEm: consentidoEm,
        },
      ]);
      this.inserirComId(this.contas, dados.contas);
      this.inserirComId(this.faturas, dados.faturas);
      this.inserirTransacoes(dados.transacoes);
      this.inserirComId(
        this.recorrencias,
        dados.recorrencias.map((recorrencia) => ({ ...recorrencia, espacoId })),
      );
    },
    gravarSincronizacao: async (espacoId, conexaoId, transacoes, momento) => {
      for (const transacao of transacoes) {
        const existe = this.transacoes.some(
          (t) => t.contaId === transacao.contaId && t.idExterno === transacao.idExterno,
        );
        if (!existe) {
          this.inserirTransacoes([transacao]);
        }
      }
      for (const conexao of this.conexoes) {
        if (conexao.id === conexaoId && conexao.espacoId === espacoId) {
          conexao.ultimaSincEm = instante(momento);
        }
      }
    },
    marcarExpiradas: async (espacoId, conexaoIds) => {
      for (const conexao of this.conexoes) {
        if (
          conexaoIds.includes(conexao.id) &&
          conexao.espacoId === espacoId &&
          conexao.status === 'ATIVA'
        ) {
          conexao.status = 'EXPIRADA';
        }
      }
    },
    renovar: async (espacoId, conexaoId, expiraEm) => {
      for (const conexao of this.conexoes) {
        if (conexao.id === conexaoId && conexao.espacoId === espacoId) {
          conexao.status = 'ATIVA';
          conexao.expiraEm = instante(expiraEm);
        }
      }
    },
    marcarRevogada: async (espacoId, conexaoId) => {
      for (const conexao of this.conexoes) {
        if (conexao.id === conexaoId && conexao.espacoId === espacoId) {
          conexao.status = 'REVOGADA';
        }
      }
    },
    apagar: async (espacoId, conexaoId) => {
      remover(this.conexoes, (c) => c.id === conexaoId && c.espacoId === espacoId);
    },
  });

  readonly contaRepository = comoClasse<ContaRepository>({
    listar: async (espacoId) =>
      ordenarContas(this.contasDoEspaco(espacoId).map((conta) => this.converterConta(conta))),
    buscarPorId: async (espacoId, contaId) => {
      const conta = this.contaDoEspaco(contaId, espacoId);
      return conta ? this.converterConta(conta) : null;
    },
    listarDaConexao: async (espacoId, conexaoId) =>
      this.contasDaConexao(espacoId, conexaoId).map(({ id, apelido }) => ({ id, apelido })),
    apagarDaConexao: async (espacoId, conexaoId) => {
      const ids = new Set(this.contasDaConexao(espacoId, conexaoId).map((conta) => conta.id));
      remover(this.contas, (conta) => ids.has(conta.id));
    },
    listarEntradas: async (espacoId) =>
      ordenarContas(this.contasDoEspaco(espacoId).map((conta) => this.converterConta(conta))).map(
        (conta) => ({
          id: conta.id,
          tipo: conta.tipo,
          apelido: conta.apelido,
          saldoCentavos: conta.saldoCentavos,
          limiteCentavos: conta.limiteCentavos,
          instituicaoId: conta.instituicaoId,
          instituicao: conta.instituicao,
        }),
      ),
  });

  readonly faturaRepository = comoClasse<FaturaRepository>({
    listarEntradas: async (espacoId) =>
      this.faturas
        .filter((fatura) => this.contaDoEspaco(fatura.contaId, espacoId) !== undefined)
        .sort((a, b) => comparar(a.vencimento, b.vencimento) || comparar(a.id, b.id))
        .map((fatura) => ({
          id: fatura.id,
          contaId: fatura.contaId,
          apelidoConta: exigir(
            this.contas.find((conta) => conta.id === fatura.contaId),
            `conta ${fatura.contaId}`,
          ).apelido,
          vencimento: fatura.vencimento,
          valorParcialCentavos: fatura.valorParcialCentavos,
          status: fatura.status,
        })),
    listarDaConexao: async (espacoId, conexaoId) => {
      const contaIds = new Set(this.contasDaConexao(espacoId, conexaoId).map((conta) => conta.id));
      return this.faturas
        .filter((fatura) => contaIds.has(fatura.contaId))
        .map(({ id, contaId, vencimento }) => ({ id, contaId, vencimento }));
    },
    apagarDaConexao: async (espacoId, conexaoId) => {
      const contaIds = new Set(this.contasDaConexao(espacoId, conexaoId).map((conta) => conta.id));
      remover(this.faturas, (fatura) => contaIds.has(fatura.contaId));
    },
  });

  readonly transacaoRepository = comoClasse<TransacaoRepository>({
    listar: async (espacoId) =>
      this.transacoesDoEspaco(espacoId).map((transacao) => this.converterTransacao(transacao)),
    buscarPorId: async (espacoId, transacaoId) => {
      const transacao = this.transacoesDoEspaco(espacoId).find((t) => t.id === transacaoId);
      return transacao ? this.converterTransacao(transacao) : null;
    },
    reclassificar: async (espacoId, transacaoId, categoriaId) => {
      for (const transacao of this.transacoesDoEspaco(espacoId)) {
        if (transacao.id === transacaoId) {
          transacao.categoriaId = categoriaId;
          transacao.categoriaManual = true;
        }
      }
    },
    listarEntradas: async (espacoId) =>
      this.transacoesDoEspaco(espacoId)
        .sort((a, b) => comparar(b.data, a.data) || comparar(a.id, b.id))
        .map((transacao) => ({
          id: transacao.id,
          contaId: transacao.contaId,
          categoriaId: transacao.categoriaId,
          data: transacao.data,
          descricao: transacao.descricao,
          tipo: transacao.tipo,
          parcelaAtual: transacao.parcelaAtual,
          parcelasTotal: transacao.parcelasTotal,
          compraId: transacao.compraId,
          valorCentavos: transacao.valorCentavos,
        })),
    listarChavesExternasDaConexao: async (espacoId, conexaoId) => {
      const contaIds = new Set(this.contasDaConexao(espacoId, conexaoId).map((conta) => conta.id));
      return this.transacoes
        .filter((transacao) => contaIds.has(transacao.contaId))
        .map(({ contaId, idExterno }) => ({ contaId, idExterno }));
    },
    apagarDaConexao: async (espacoId, conexaoId) => {
      const contaIds = new Set(this.contasDaConexao(espacoId, conexaoId).map((conta) => conta.id));
      remover(this.transacoes, (transacao) => contaIds.has(transacao.contaId));
    },
  });

  readonly recorrenciaRepository = comoClasse<RecorrenciaRepository>({
    listarEntradas: async (espacoId) =>
      this.recorrencias
        .filter((recorrencia) => recorrencia.espacoId === espacoId)
        .sort((a, b) => a.diaPrevisto - b.diaPrevisto || comparar(a.id, b.id))
        .map(({ id, contaId, descricao, valorEstimadoCentavos, diaPrevisto }) => ({
          id,
          contaId,
          descricao,
          diaPrevisto,
          valorEstimadoCentavos,
        })),
    apagarDaConexao: async (espacoId, conexaoId) => {
      const contaIds = new Set(
        this.contas.filter((conta) => conta.conexaoId === conexaoId).map((conta) => conta.id),
      );
      remover(
        this.recorrencias,
        (recorrencia) => recorrencia.espacoId === espacoId && contaIds.has(recorrencia.contaId),
      );
    },
  });

  readonly envelopeRepository = comoClasse<EnvelopeRepository>({
    listarEntradas: async (espacoId, mes) =>
      ordenarEnvelopes(
        this.envelopes
          .filter(
            (envelope) =>
              envelope.espacoId === espacoId && (mes === undefined || envelope.mes === mes),
          )
          .map((envelope) => this.converterEnvelope(envelope)),
      ),
    buscarPorId: async (espacoId, envelopeId) => {
      const envelope = this.envelopes.find((e) => e.id === envelopeId && e.espacoId === espacoId);
      return envelope ? this.converterEnvelope(envelope) : null;
    },
    criar: async (espacoId, novo) => {
      const repetido = this.envelopes.some(
        (e) => e.espacoId === espacoId && e.categoriaId === novo.categoriaId && e.mes === novo.mes,
      );
      if (repetido) {
        return null;
      }
      const id = this.gerarIdRegistro();
      this.envelopes.push({
        id,
        espacoId,
        categoriaId: novo.categoriaId,
        mes: novo.mes,
        limiteCentavos: novo.limiteCentavos,
      });
      return id;
    },
    alterarLimite: async (espacoId, envelopeId, limiteCentavos) => {
      for (const envelope of this.envelopes) {
        if (envelope.id === envelopeId && envelope.espacoId === espacoId) {
          envelope.limiteCentavos = limiteCentavos;
        }
      }
    },
    apagar: async (espacoId, envelopeId) => {
      remover(this.envelopes, (e) => e.id === envelopeId && e.espacoId === espacoId);
    },
    apagarDoEspaco: async (espacoId) => {
      remover(this.envelopes, (envelope) => envelope.espacoId === espacoId);
    },
  });

  readonly alertaRepository = comoClasse<AlertaRepository>({
    gravarPorChave: async (espacoId, alertas) => {
      for (const alerta of alertas) {
        const existente = this.alertas.find(
          (a) => a.espacoId === espacoId && a.chave === alerta.chave,
        );
        if (existente) {
          existente.mensagem = alerta.mensagem;
        } else {
          this.alertas.push({
            id: this.gerarIdRegistro(),
            espacoId,
            tipo: alerta.tipo,
            chave: alerta.chave,
            mensagem: alerta.mensagem,
            lido: false,
            criadoEm: this.agora(),
          });
        }
      }
    },
    listar: async (espacoId) =>
      this.alertas
        .filter((alerta) => alerta.espacoId === espacoId)
        .sort((a, b) => comparar(a.chave, b.chave))
        .map((alerta) => this.converterAlerta(alerta)),
    buscarPorId: async (espacoId, alertaId) => {
      const alerta = this.alertas.find((a) => a.id === alertaId && a.espacoId === espacoId);
      return alerta ? this.converterAlerta(alerta) : null;
    },
    marcarLido: async (espacoId, alertaId, lido) => {
      for (const alerta of this.alertas) {
        if (alerta.id === alertaId && alerta.espacoId === espacoId) {
          alerta.lido = lido;
        }
      }
    },
    apagarPorChaves: async (espacoId, chaves) => {
      remover(this.alertas, (a) => a.espacoId === espacoId && chaves.includes(a.chave));
    },
    apagarDoEspaco: async (espacoId) => {
      remover(this.alertas, (alerta) => alerta.espacoId === espacoId);
    },
    apagarPorPrefixo: async (espacoId, prefixo) => {
      remover(
        this.alertas,
        (a) => a.espacoId === espacoId && a.tipo === 'ENVELOPE' && a.chave.startsWith(prefixo),
      );
    },
  });

  readonly catalogoRepository = comoClasse<CatalogoRepository>({
    listarInstituicoesAtivas: async () =>
      ordenarPorNome(this.instituicoes.filter((instituicao) => instituicao.ativa)).map(
        (instituicao) => ({ ...instituicao }),
      ),
    buscarInstituicao: async (instituicaoId) => {
      const instituicao = this.instituicoes.find((i) => i.id === instituicaoId);
      return instituicao ? { ...instituicao } : null;
    },
    listarCategorias: async () =>
      ordenarPorNome(this.categorias).map((categoria) => ({ ...categoria })),
    buscarCategoria: async (categoriaId) => {
      const categoria = this.categorias.find((c) => c.id === categoriaId);
      return categoria ? { ...categoria } : null;
    },
    listarRegras: async () => this.regras.map((regra) => ({ ...regra })),
  });

  readonly espacoRepository = comoClasse<EspacoRepository>({
    obterPlano: async (espacoId) =>
      this.espacos.find((espaco) => espaco.id === espacoId)?.plano ?? null,
    buscar: async (espacoId) => {
      const espaco = this.espacos.find((e) => e.id === espacoId);
      return espaco ? { ...espaco } : null;
    },
    listarIds: async () => this.espacos.map(({ id }) => id).sort(comparar),
    listarMembros: async (espacoId) =>
      this.membros
        .filter((membro) => membro.espacoId === espacoId)
        .map(({ usuarioId, papel }) => {
          const usuario = exigir(
            this.usuarios.find((u) => u.id === usuarioId),
            `usuário ${usuarioId}`,
          );
          return { usuarioId, papel, nome: usuario.nome, email: usuario.email };
        }),
    criarComTitular: async (nome, usuarioId) => {
      const espaco = this.criarEspaco(nome);
      this.criarMembro({ espacoId: espaco.id, usuarioId, papel: 'TITULAR' });
      return espaco.id;
    },
    adicionarMembro: async (espacoId, usuarioId, papel) => {
      this.criarMembro({ espacoId, usuarioId, papel });
    },
    removerMembro: async (espacoId, usuarioId) => {
      remover(this.membros, (m) => m.espacoId === espacoId && m.usuarioId === usuarioId);
    },
    promoverATitular: async (espacoId, usuarioId) => {
      for (const membro of this.membros) {
        if (membro.espacoId === espacoId && membro.usuarioId === usuarioId) {
          membro.papel = 'TITULAR';
        }
      }
    },
    apagarComMembros: async (espacoId) => {
      remover(this.membros, (membro) => membro.espacoId === espacoId);
      if (remover(this.espacos, (espaco) => espaco.id === espacoId) === 0) {
        throw erroPrisma('P2025');
      }
    },
  });

  readonly conviteRepository = comoClasse<ConviteRepository>({
    listar: async (espacoId) =>
      ordenarConvites(
        this.convites
          .filter((convite) => convite.espacoId === espacoId)
          .map(({ id, email, token, status, expiraEm }) => ({
            id,
            email,
            token,
            status,
            expiraEm,
          })),
      ),
    buscarPorToken: async (token) => {
      const convite = this.convites.find((c) => c.token === token);
      return convite
        ? {
            id: convite.id,
            email: convite.email,
            token: convite.token,
            status: convite.status,
            expiraEm: convite.expiraEm,
            espacoId: convite.espacoId,
          }
        : null;
    },
    criar: async (espacoId, novo) => {
      if (this.convites.some((convite) => convite.token === novo.token)) {
        throw erroPrisma('P2002');
      }
      const convite: ConviteLinha = {
        id: this.gerarIdRegistro(),
        espacoId,
        email: novo.email,
        token: novo.token,
        status: 'PENDENTE',
        expiraEm: instante(novo.expiraEm),
      };
      this.convites.push(convite);
      return {
        id: convite.id,
        email: convite.email,
        token: convite.token,
        status: convite.status,
        expiraEm: convite.expiraEm,
      };
    },
    marcarExpirados: async (espacoId, conviteIds) => {
      for (const convite of this.convites) {
        if (
          conviteIds.includes(convite.id) &&
          convite.espacoId === espacoId &&
          convite.status === 'PENDENTE'
        ) {
          convite.status = 'EXPIRADO';
        }
      }
    },
    marcarAceito: async (espacoId, conviteId) => {
      for (const convite of this.convites) {
        if (convite.id === conviteId && convite.espacoId === espacoId) {
          convite.status = 'ACEITO';
        }
      }
    },
    apagarDoEspaco: async (espacoId) => {
      remover(this.convites, (convite) => convite.espacoId === espacoId);
    },
  });

  readonly usuarioRepository = comoClasse<UsuarioRepository>({
    buscarSessao: async (usuarioId) => {
      const usuario = this.usuarios.find((u) => u.id === usuarioId);
      return usuario
        ? {
            status: usuario.status,
            papelSistema: usuario.papelSistema,
            membro: this.sessaoDoMembro(usuario.id),
          }
        : null;
    },
    buscarCredencialPorEmail: async (email) => {
      const usuario = this.usuarios.find((u) => u.email === email);
      return usuario
        ? {
            id: usuario.id,
            senhaHash: usuario.senhaHash,
            status: usuario.status,
            papelSistema: usuario.papelSistema,
            membro: this.sessaoDoMembro(usuario.id),
          }
        : null;
    },
    buscarIdentidade: async (usuarioId) => {
      const usuario = this.usuarios.find((u) => u.id === usuarioId);
      return usuario
        ? {
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email,
            papelSistema: usuario.papelSistema,
          }
        : null;
    },
    criar: async (novo) => this.criarUsuario(novo).id,
    apagar: async (usuarioId) => {
      if (remover(this.usuarios, (usuario) => usuario.id === usuarioId) === 0) {
        throw erroPrisma('P2025');
      }
    },
    existeEmail: async (email) => this.usuarios.some((usuario) => usuario.email === email),
    criarComEspaco: async (novo) => {
      if (this.usuarios.some((usuario) => usuario.email === novo.email)) {
        return null;
      }
      const usuario = this.criarUsuario(novo);
      const espaco = this.criarEspaco(novo.nomeEspaco);
      this.criarMembro({ espacoId: espaco.id, usuarioId: usuario.id, papel: 'TITULAR' });
      return { usuarioId: usuario.id, espacoId: espaco.id };
    },
    buscarMe: async (usuarioId): Promise<MeResposta | null> => {
      const usuario = this.usuarios.find((u) => u.id === usuarioId);
      if (!usuario) {
        return null;
      }
      const membro = this.membros.find((m) => m.usuarioId === usuarioId);
      const espaco = membro && this.espacos.find((e) => e.id === membro.espacoId);
      return {
        usuario: {
          id: usuario.id,
          nome: usuario.nome,
          email: usuario.email,
          papelSistema: usuario.papelSistema,
          status: usuario.status,
          criadoEm: usuario.criadoEm,
        },
        espaco:
          membro && espaco && usuario.papelSistema !== 'ADMIN'
            ? {
                id: espaco.id,
                nome: espaco.nome,
                plano: espaco.plano,
                papel: membro.papel,
                criadoEm: espaco.criadoEm,
              }
            : null,
      };
    },
  });

  readonly auditoriaRepository = comoClasse<AuditoriaRepository>({
    registrar: async (espacoId, registro) => {
      this.auditoria.push({
        id: this.gerarIdRegistro(),
        espacoId,
        usuarioId: registro.usuarioId,
        acao: registro.acao,
        detalhe: registro.detalhe,
        criadoEm: this.agora(),
      });
    },
    listar: async (espacoId) =>
      this.auditoria
        .filter((registro) => registro.espacoId === espacoId)
        .sort((a, b) => comparar(a.id, b.id))
        .map((registro) => ({
          id: registro.id,
          espacoId: registro.espacoId,
          usuarioId: registro.usuarioId,
          acao: registro.acao as AcaoAuditoria,
          detalhe: registro.detalhe,
          criadoEm: registro.criadoEm,
          usuario: registro.usuarioId === null ? null : this.nomeDoUsuario(registro.usuarioId),
        })),
    apagarDoEspaco: async (espacoId) => {
      remover(this.auditoria, (registro) => registro.espacoId === espacoId);
    },
    anonimizarUsuario: async (usuarioId) => {
      for (const registro of this.auditoria) {
        if (registro.usuarioId === usuarioId) {
          registro.usuarioId = null;
        }
      }
    },
  });

  readonly adminRepository = comoClasse<AdminRepository>({
    listarInstituicoes: async () => this.instituicoes.map((instituicao) => ({ ...instituicao })),
    criarInstituicao: async (dados) => {
      const instituicao: InstituicaoLinha = {
        id: this.gerarIdRegistro(),
        nome: dados.nome,
        tipo: dados.tipo,
        ativa: dados.ativa ?? true,
      };
      this.instituicoes.push(instituicao);
      return { ...instituicao };
    },
    alterarInstituicao: async (instituicaoId, dados) => {
      const instituicao = this.instituicoes.find((i) => i.id === instituicaoId);
      if (!instituicao) {
        return null;
      }
      instituicao.nome = dados.nome ?? instituicao.nome;
      instituicao.tipo = dados.tipo ?? instituicao.tipo;
      instituicao.ativa = dados.ativa ?? instituicao.ativa;
      return { ...instituicao };
    },
    listarCategorias: async () => this.categorias.map((categoria) => ({ ...categoria })),
    buscarCategoriaPorNome: async (nome) => {
      const categoria = this.categorias.find((c) => c.nome === nome);
      return categoria ? { ...categoria } : null;
    },
    criarCategoria: async (nome) => this.criarCategoriaOuNulo(nome),
    alterarCategoria: async (categoriaId, nome) => {
      const categoria = this.categorias.find((c) => c.id === categoriaId);
      if (!categoria) {
        return undefined;
      }
      if (this.categorias.some((c) => c.id !== categoriaId && c.nome === nome)) {
        return null;
      }
      categoria.nome = nome;
      return { ...categoria };
    },
    listarRegras: async () => this.regras.map((regra) => this.converterRegra(regra)),
    criarRegra: async (dados) => {
      const regra: RegraEntrada = {
        id: this.gerarIdRegistro(),
        categoriaId: dados.categoriaId,
        padraoDescricao: dados.padraoDescricao,
        ordem: dados.ordem,
      };
      this.regras.push(regra);
      return this.converterRegra(regra);
    },
    apagarRegra: async (regraId) => remover(this.regras, (regra) => regra.id === regraId) > 0,
    listarUsuarios: async () => this.usuarios.map((usuario) => this.converterUsuarioAdmin(usuario)),
    buscarUsuario: async (usuarioId) => {
      const usuario = this.usuarios.find((u) => u.id === usuarioId);
      return usuario ? this.converterUsuarioAdmin(usuario) : null;
    },
    alterarUsuario: async (usuarioId, alteracao) => {
      if (alteracao.status !== undefined) {
        const usuario = this.usuarios.find((u) => u.id === usuarioId);
        if (!usuario) {
          throw erroPrisma('P2025');
        }
        usuario.status = alteracao.status;
      }
      if (alteracao.plano !== undefined) {
        const { espacoId, valor } = alteracao.plano;
        const espaco = this.espacos.find((e) => e.id === espacoId);
        if (!espaco) {
          throw erroPrisma('P2025');
        }
        espaco.plano = valor;
      }
    },
    contarUsuarios: async () => this.usuarios.length,
    listarInstituicoesDasConexoes: async () =>
      this.conexoes.map(({ instituicaoId }) => ({ instituicaoId })),
    listarCategorizacaoDasTransacoes: async () =>
      this.transacoes.map(({ categoriaId, categoriaManual }) => ({ categoriaId, categoriaManual })),
  });

  readonly transacaoBanco = comoClasse<TransacaoBanco>({
    executar: async (trabalho) => trabalho(CLIENTE_FALSO),
  });

  readonly senhaService = comoClasse<SenhaService>({
    gerarHash: async (senha) => `hash:${senha}`,
    conferir: async (senhaHash, senha) => senhaHash === `hash:${senha}`,
  });

  provedores(): { provide: unknown; useValue: unknown }[] {
    return [
      { provide: PrismaService, useValue: {} },
      { provide: TransacaoBanco, useValue: this.transacaoBanco },
      { provide: SenhaService, useValue: this.senhaService },
      { provide: ConexaoRepository, useValue: this.conexaoRepository },
      { provide: ContaRepository, useValue: this.contaRepository },
      { provide: FaturaRepository, useValue: this.faturaRepository },
      { provide: TransacaoRepository, useValue: this.transacaoRepository },
      { provide: RecorrenciaRepository, useValue: this.recorrenciaRepository },
      { provide: EnvelopeRepository, useValue: this.envelopeRepository },
      { provide: AlertaRepository, useValue: this.alertaRepository },
      { provide: CatalogoRepository, useValue: this.catalogoRepository },
      { provide: EspacoRepository, useValue: this.espacoRepository },
      { provide: ConviteRepository, useValue: this.conviteRepository },
      { provide: UsuarioRepository, useValue: this.usuarioRepository },
      { provide: AuditoriaRepository, useValue: this.auditoriaRepository },
      { provide: AdminRepository, useValue: this.adminRepository },
    ];
  }
}
