// Banco em memória dos testes do módulo de espaço. Fica fora do build (tsconfig.build.json).
import type {
  ConexaoResposta,
  PapelEspaco,
  PapelSistema,
  Plano,
  RegistroAuditoriaResposta,
  StatusConvite,
  TokenPayload,
} from '@norte/domain';
import { ESPACO_IDS, USUARIO_IDS } from '@norte/fixtures';
import type { AlertaRepository } from '../../alertas/alerta.repository.js';
import type { AlertaService } from '../../alertas/alerta.service.js';
import type { AuthService } from '../../auth/auth.service.js';
import type { SenhaService } from '../../auth/senha.service.js';
import type { UsuarioRepository } from '../../auth/usuario.repository.js';
import type { ConexaoRepository } from '../../conexoes/conexao.repository.js';
import type { ConexaoService } from '../../conexoes/conexao.service.js';
import type { EnvelopeRepository } from '../../envelopes/envelope.repository.js';
import type {
  AuditoriaRepository,
  NovoRegistroAuditoria,
} from '../../privacidade/auditoria.repository.js';
import type { ClienteBanco, TransacaoBanco } from '../../prisma/transacao-banco.js';
import { ConviteService } from '../convite.service.js';
import type { ConviteDoToken, ConviteRepository } from '../convite.repository.js';
import type { EspacoRepository } from '../espaco.repository.js';
import { EspacoService } from '../espaco.service.js';
import { ExclusaoContaService } from '../exclusao-conta.service.js';

export const AGORA = new Date('2026-12-15T15:00:00.000Z');
export const ESPACO_BEATRIZ = '40000000-0000-4000-8000-0000000000b1';
export const BEATRIZ = '30000000-0000-4000-8000-0000000000b1';
/** Cliente de transação de mentira: os dublês anotam as escritas que o recebem. */
export const TX = { transacao: 'aberta' } as unknown as ClienteBanco;

interface Usuario {
  id: string;
  nome: string;
  email: string;
  papelSistema: PapelSistema;
  senhaHash: string;
}

interface Membro {
  espacoId: string;
  usuarioId: string;
  papel: PapelEspaco;
}

interface Conexao extends ConexaoResposta {
  espacoId: string;
}

export interface RegistroGravado extends NovoRegistroAuditoria {
  espacoId: string;
}

export class BancoEspaco {
  readonly registro: string[] = [];
  readonly usuarios: Usuario[] = [];
  readonly espacos: { id: string; nome: string; plano: Plano }[] = [];
  readonly membros: Membro[] = [];
  readonly convites: ConviteDoToken[] = [];
  readonly conexoes: Conexao[] = [];
  readonly alertas: { espacoId: string; chave: string }[] = [];
  readonly envelopes: { espacoId: string; id: string }[] = [];
  readonly auditoria: RegistroGravado[] = [];
  private proximoId = 1;

  constructor() {
    this.adicionarUsuario(USUARIO_IDS.camila, 'Camila Duarte', 'camila@norte.example');
    this.adicionarUsuario(USUARIO_IDS.rodrigo, 'Rodrigo Pires', 'rodrigo@norte.example');
    this.adicionarUsuario(USUARIO_IDS.leticia, 'Letícia Pires', 'leticia@norte.example');
    this.adicionarUsuario(USUARIO_IDS.marcos, 'Marcos Leal', 'marcos@norte.example');
    this.adicionarUsuario(BEATRIZ, 'Beatriz Souza', 'beatriz@norte.example');
    this.adicionarUsuario(USUARIO_IDS.admin, 'Admin Norte', 'admin@norte.example', 'ADMIN');
    this.adicionarEspaco(ESPACO_IDS.camila, 'Espaço de Camila', 'NORTE_PLUS', [
      [USUARIO_IDS.camila, 'TITULAR'],
    ]);
    this.adicionarEspaco(ESPACO_IDS.rodrigo, 'Espaço de Rodrigo', 'NORTE_PLUS', [
      [USUARIO_IDS.rodrigo, 'TITULAR'],
      [USUARIO_IDS.leticia, 'SEGUNDO_TITULAR'],
    ]);
    this.adicionarEspaco(ESPACO_IDS.marcos, 'Espaço de Marcos', 'FREE', [
      [USUARIO_IDS.marcos, 'TITULAR'],
    ]);
    this.adicionarEspaco(ESPACO_BEATRIZ, 'Espaço de Beatriz', 'FREE', [[BEATRIZ, 'TITULAR']]);
  }

  gerarId(prefixo: string): string {
    return `${prefixo}-${this.proximoId++}`;
  }

  adicionarUsuario(
    id: string,
    nome: string,
    email: string,
    papelSistema: PapelSistema = 'USUARIO',
  ): void {
    this.usuarios.push({ id, nome, email, papelSistema, senhaHash: 'hash' });
  }

  adicionarEspaco(id: string, nome: string, plano: Plano, membros: [string, PapelEspaco][]): void {
    this.espacos.push({ id, nome, plano });
    for (const [usuarioId, papel] of membros) {
      this.membros.push({ espacoId: id, usuarioId, papel });
    }
  }

  adicionarConexao(
    espacoId: string,
    usuarioId: string,
    dados: Partial<ConexaoResposta> & { id: string },
  ): void {
    this.conexoes.push({
      espacoId,
      instituicaoId: 'instituicao',
      instituicao: 'Banco Solário',
      tipoInstituicao: 'BANCO',
      usuarioId,
      usuario: this.usuarios.find((u) => u.id === usuarioId)?.nome ?? '',
      escopos: ['CONTAS'],
      status: 'ATIVA',
      consentidoEm: AGORA.toISOString(),
      expiraEm: '2027-12-15T15:00:00.000Z',
      ultimaSincEm: AGORA.toISOString(),
      ...dados,
    });
  }

  adicionarConvite(
    espacoId: string,
    email: string,
    status: StatusConvite = 'PENDENTE',
    expiraEm = '2026-12-20T15:00:00.000Z',
  ): ConviteDoToken {
    const convite: ConviteDoToken = {
      id: this.gerarId('convite'),
      espacoId,
      email,
      token: this.gerarId('token'),
      status,
      expiraEm,
    };
    this.convites.push(convite);
    return convite;
  }

  /** Dados que saem junto com um espaço: alerta, envelope e auditoria. */
  adicionarDadosDoEspaco(espacoId: string): void {
    this.alertas.push({ espacoId, chave: `ENVELOPE:${espacoId}:2026-12:70` });
    this.envelopes.push({ espacoId, id: this.gerarId('envelope') });
    this.auditoria.push({ espacoId, usuarioId: null, acao: 'CONEXAO_CRIADA', detalhe: 'Banco' });
  }

  membroDe(usuarioId: string): Membro | undefined {
    return this.membros.find((membro) => membro.usuarioId === usuarioId);
  }

  limparRegistro(): void {
    this.registro.length = 0;
  }

  private anotar(evento: string, cliente?: ClienteBanco): void {
    this.registro.push(cliente === TX ? `tx:${evento}` : evento);
  }

  private remover<T>(linhas: T[], sair: (linha: T) => boolean): void {
    linhas.splice(0, linhas.length, ...linhas.filter((linha) => !sair(linha)));
  }

  private listarMembros(espacoId: string) {
    return this.membros
      .filter((membro) => membro.espacoId === espacoId)
      .map(({ usuarioId, papel }) => {
        const usuario = this.usuarios.find((u) => u.id === usuarioId);
        return { usuarioId, papel, nome: usuario?.nome ?? '', email: usuario?.email ?? '' };
      });
  }

  readonly espacoRepository: Partial<EspacoRepository> = {
    obterPlano: async (espacoId) => this.espacos.find((e) => e.id === espacoId)?.plano ?? null,
    buscar: async (espacoId) => {
      const espaco = this.espacos.find((e) => e.id === espacoId);
      return espaco ? { ...espaco, criadoEm: AGORA.toISOString() } : null;
    },
    listarIds: async () => this.espacos.map((espaco) => espaco.id),
    listarMembros: async (espacoId) => this.listarMembros(espacoId),
    criarComTitular: async (nome, usuarioId, cliente) => {
      const id = this.gerarId('espaco');
      this.anotar(`espaco.criar:${nome}`, cliente);
      this.adicionarEspaco(id, nome, 'FREE', [[usuarioId, 'TITULAR']]);
      return id;
    },
    adicionarMembro: async (espacoId, usuarioId, papel, cliente) => {
      this.anotar(`membro.adicionar:${papel}`, cliente);
      this.membros.push({ espacoId, usuarioId, papel });
    },
    removerMembro: async (espacoId, usuarioId, cliente) => {
      this.anotar('membro.remover', cliente);
      this.remover(this.membros, (m) => m.espacoId === espacoId && m.usuarioId === usuarioId);
    },
    promoverATitular: async (espacoId, usuarioId, cliente) => {
      this.anotar('membro.promover', cliente);
      const membro = this.membros.find((m) => m.espacoId === espacoId && m.usuarioId === usuarioId);
      if (membro) {
        membro.papel = 'TITULAR';
      }
    },
    apagarComMembros: async (espacoId, cliente) => {
      this.anotar('espaco.apagar', cliente);
      this.remover(this.membros, (m) => m.espacoId === espacoId);
      this.remover(this.espacos, (e) => e.id === espacoId);
    },
  };

  readonly conviteRepository: Partial<ConviteRepository> = {
    listar: async (espacoId) =>
      this.convites
        .filter((c) => c.espacoId === espacoId)
        .map(({ id, email, token, status, expiraEm }) => ({ id, email, token, status, expiraEm })),
    buscarPorToken: async (token) => {
      const convite = this.convites.find((c) => c.token === token);
      return convite ? { ...convite } : null;
    },
    criar: async (espacoId, novo, cliente) => {
      this.anotar('convite.criar', cliente);
      const convite = { id: this.gerarId('convite'), espacoId, status: 'PENDENTE' as const };
      this.convites.push({ ...convite, ...novo });
      return { id: convite.id, status: convite.status, ...novo };
    },
    marcarExpirados: async (espacoId, ids) => {
      this.anotar('convite.marcarExpirados');
      for (const convite of this.convites) {
        if (convite.espacoId === espacoId && ids.includes(convite.id)) {
          convite.status = 'EXPIRADO';
        }
      }
    },
    marcarAceito: async (espacoId, conviteId, cliente) => {
      this.anotar('convite.marcarAceito', cliente);
      const convite = this.convites.find((c) => c.id === conviteId && c.espacoId === espacoId);
      if (convite) {
        convite.status = 'ACEITO';
      }
    },
    apagarDoEspaco: async (espacoId, cliente) => {
      this.anotar('convite.apagarDoEspaco', cliente);
      this.remover(this.convites, (c) => c.espacoId === espacoId);
    },
  };

  readonly conexaoRepository: Partial<ConexaoRepository> = {
    listar: async (espacoId) =>
      this.conexoes.filter((c) => c.espacoId === espacoId).map((c) => ({ ...c })),
    listarConsentidasPorUsuario: async (usuarioId) =>
      this.conexoes
        .filter((c) => c.usuarioId === usuarioId)
        .map(({ id, espacoId }) => ({ id, espacoId })),
  };

  /** A R5 e a exclusão por inteiro têm teste próprio em `conexao.service.spec.ts`. */
  readonly conexaoService: Partial<ConexaoService> = {
    listar: async (espacoId) =>
      this.conexoes.filter((c) => c.espacoId === espacoId).map((c) => ({ ...c })),
    revogarNaTransacao: async (espacoId, conexao, autorId, cliente) => {
      this.anotar(`conexao.revogar:${conexao.id}`, cliente);
      const gravada = this.conexoes.find((c) => c.id === conexao.id && c.espacoId === espacoId);
      if (gravada) {
        gravada.status = 'REVOGADA';
      }
      this.auditoria.push({
        espacoId,
        usuarioId: autorId,
        acao: 'CONEXAO_REVOGADA',
        detalhe: conexao.instituicao,
      });
    },
    excluirPorInteiroNaTransacao: async (espacoId, conexaoId, cliente) => {
      this.anotar(`conexao.excluirPorInteiro:${conexaoId}`, cliente);
      this.remover(this.conexoes, (c) => c.id === conexaoId && c.espacoId === espacoId);
    },
  };

  readonly envelopeRepository: Partial<EnvelopeRepository> = {
    apagarDoEspaco: async (espacoId, cliente) => {
      this.anotar('envelope.apagarDoEspaco', cliente);
      this.remover(this.envelopes, (e) => e.espacoId === espacoId);
    },
  };

  readonly alertaRepository: Partial<AlertaRepository> = {
    apagarDoEspaco: async (espacoId, cliente) => {
      this.anotar('alerta.apagarDoEspaco', cliente);
      this.remover(this.alertas, (a) => a.espacoId === espacoId);
    },
  };

  readonly alertaService: Partial<AlertaService> = {
    recalcular: async (espacoId) => {
      this.anotar(`alertas.recalcular:${espacoId}`);
      return [];
    },
  };

  readonly auditoriaRepository: Partial<AuditoriaRepository> = {
    registrar: async (espacoId, registro, cliente) => {
      this.anotar(`auditoria:${registro.acao}`, cliente);
      this.auditoria.push({ espacoId, ...registro });
    },
    listar: async (espacoId) =>
      this.auditoria
        .filter((r) => r.espacoId === espacoId)
        .map((r, indice): RegistroAuditoriaResposta => ({
          id: `registro-${indice}`,
          espacoId: r.espacoId,
          usuarioId: r.usuarioId,
          usuario: null,
          acao: r.acao,
          detalhe: r.detalhe,
          criadoEm: AGORA.toISOString(),
        })),
    apagarDoEspaco: async (espacoId, cliente) => {
      this.anotar('auditoria.apagarDoEspaco', cliente);
      this.remover(this.auditoria, (r) => r.espacoId === espacoId);
    },
    anonimizarUsuario: async (usuarioId, cliente) => {
      this.anotar('auditoria.anonimizar', cliente);
      for (const registro of this.auditoria) {
        if (registro.usuarioId === usuarioId) {
          registro.usuarioId = null;
        }
      }
    },
  };

  readonly usuarioRepository: Partial<UsuarioRepository> = {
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
    existeEmail: async (email) => this.usuarios.some((u) => u.email === email),
    criar: async (novo, cliente) => {
      const id = this.gerarId('usuario');
      this.anotar('usuario.criar', cliente);
      this.usuarios.push({ id, papelSistema: 'USUARIO', ...novo });
      return id;
    },
    apagar: async (usuarioId, cliente) => {
      this.anotar('usuario.apagar', cliente);
      this.remover(this.usuarios, (u) => u.id === usuarioId);
    },
  };

  readonly senhaService: Partial<SenhaService> = {
    gerarHash: async (senha) => `hash:${senha}`,
  };

  /** O token devolvido é o próprio payload, para o teste ler o espaço e o papel. */
  readonly authService: Partial<AuthService> = {
    emitirToken: async (payload: TokenPayload) => ({ token: JSON.stringify(payload) }),
  };

  readonly transacaoBanco: Partial<TransacaoBanco> = {
    executar: async <T>(trabalho: (cliente: ClienteBanco) => Promise<T>): Promise<T> => {
      this.registro.push('transacao:inicio');
      const resultado = await trabalho(TX);
      this.registro.push('transacao:fim');
      return resultado;
    },
  };

  criarEspacoService(): EspacoService {
    return new EspacoService(
      this.espacoRepository as EspacoRepository,
      this.conviteRepository as ConviteRepository,
      this.conexaoRepository as ConexaoRepository,
      this.conexaoService as ConexaoService,
      this.envelopeRepository as EnvelopeRepository,
      this.alertaRepository as AlertaRepository,
      this.alertaService as AlertaService,
      this.auditoriaRepository as AuditoriaRepository,
      this.transacaoBanco as TransacaoBanco,
    );
  }

  criarConviteService(): ConviteService {
    return new ConviteService(
      this.conviteRepository as ConviteRepository,
      this.espacoRepository as EspacoRepository,
      this.criarEspacoService(),
      this.conexaoService as ConexaoService,
      this.usuarioRepository as UsuarioRepository,
      this.senhaService as SenhaService,
      this.authService as AuthService,
      this.auditoriaRepository as AuditoriaRepository,
      this.transacaoBanco as TransacaoBanco,
    );
  }

  criarExclusaoContaService(): ExclusaoContaService {
    return new ExclusaoContaService(
      this.espacoRepository as EspacoRepository,
      this.criarEspacoService(),
      this.conexaoRepository as ConexaoRepository,
      this.conexaoService as ConexaoService,
      this.usuarioRepository as UsuarioRepository,
      this.auditoriaRepository as AuditoriaRepository,
      this.alertaService as AlertaService,
      this.transacaoBanco as TransacaoBanco,
    );
  }
}
