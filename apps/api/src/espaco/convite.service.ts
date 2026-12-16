import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  avaliarAceiteConvite,
  avaliarAcessoFinanceiro,
  avaliarCriacaoConvite,
  calcularExpiracaoConvite,
  contarConexoesAtivas,
  normalizarEmail,
  verificarConviteExpirado,
  type ConviteResposta,
  type DetalheErro,
  type TokenResposta,
} from '@norte/domain';
import { AuthService } from '../auth/auth.service.js';
import { SenhaService } from '../auth/senha.service.js';
import { UsuarioRepository } from '../auth/usuario.repository.js';
import {
  DominioException,
  lancarSeInvalido,
  lancarSeRecusado,
} from '../comum/dominio.exception.js';
import type { MembroContexto, UsuarioContexto } from '../comum/usuario-contexto.js';
import { ConexaoService } from '../conexoes/conexao.service.js';
import { AuditoriaRepository } from '../privacidade/auditoria.repository.js';
import { TransacaoBanco, type ClienteBanco } from '../prisma/transacao-banco.js';
import { ConviteRepository, type ConviteDoToken } from './convite.repository.js';
import { EspacoRepository } from './espaco.repository.js';
import { EspacoService } from './espaco.service.js';

const BYTES_TOKEN_CONVITE = 32;

/** Corpo do aceite. Quem não tem conta envia os dois; quem tem envia o próprio token de acesso. */
export interface DadosNovoUsuario {
  nome?: string;
  senha?: string;
}

interface Solicitante {
  usuarioId: string;
  espacoId: string;
  email: string;
  unicoMembroDoEspaco: boolean;
  temConexaoAtiva: boolean;
  membroDoEspacoDoConvite: boolean;
}

@Injectable()
export class ConviteService {
  constructor(
    private readonly convites: ConviteRepository,
    private readonly espacos: EspacoRepository,
    private readonly espacoService: EspacoService,
    private readonly conexoes: ConexaoService,
    private readonly usuarios: UsuarioRepository,
    private readonly senhas: SenhaService,
    private readonly auth: AuthService,
    private readonly auditoria: AuditoriaRepository,
    private readonly banco: TransacaoBanco,
  ) {}

  /** `POST /espaco/convites`: tabela da R3, validade de 7 dias e auditoria `CONVITE_CRIADO`. */
  async criar(
    solicitante: MembroContexto,
    email: string,
    agora: Date = new Date(),
  ): Promise<ConviteResposta> {
    const { espacoId } = solicitante;
    const [plano, membros, convites] = await Promise.all([
      this.espacos.obterPlano(espacoId),
      this.espacos.listarMembros(espacoId),
      this.espacoService.listarConvites(espacoId, agora),
    ]);
    if (!plano) {
      throw new DominioException('NAO_ENCONTRADO');
    }
    lancarSeRecusado(
      avaliarCriacaoConvite({
        papelSolicitante: solicitante.papelEspaco,
        plano,
        quantidadeMembros: membros.length,
        temConvitePendente: convites.some((convite) => convite.status === 'PENDENTE'),
      }),
    );
    const emailConvidado = normalizarEmail(email);
    return this.banco.executar(async (cliente) => {
      const convite = await this.convites.criar(
        espacoId,
        {
          email: emailConvidado,
          token: randomBytes(BYTES_TOKEN_CONVITE).toString('base64url'),
          expiraEm: calcularExpiracaoConvite(agora),
        },
        cliente,
      );
      await this.auditoria.registrar(
        espacoId,
        { usuarioId: solicitante.usuarioId, acao: 'CONVITE_CRIADO', detalhe: emailConvidado },
        cliente,
      );
      return convite;
    });
  }

  /**
   * `POST /convites/{token}/aceitar`: tabela de aceite da R3. Todo aceite válido marca o convite
   * como `ACEITO`, grava `CONVITE_ACEITO` e devolve um token de acesso já no espaço do convite.
   */
  async aceitar(
    token: string,
    usuario: UsuarioContexto | null,
    dados: DadosNovoUsuario,
    agora: Date = new Date(),
  ): Promise<TokenResposta> {
    const convite = await this.buscarConvite(token, agora);
    const solicitante = usuario ? await this.montarSolicitante(usuario, convite, agora) : null;
    const resultado = avaliarAceiteConvite({
      convite,
      solicitante,
      emailDoConviteJaCadastrado:
        solicitante !== null || (await this.usuarios.existeEmail(normalizarEmail(convite.email))),
    });
    if ('recusa' in resultado) {
      throw DominioException.de(resultado.recusa);
    }
    const usuarioId = solicitante
      ? await this.aceitarMudandoDeEspaco(convite, solicitante)
      : await this.aceitarComUsuarioNovo(convite, dados);
    return this.auth.emitirToken({
      sub: usuarioId,
      espacoId: convite.espacoId,
      papelEspaco: 'SEGUNDO_TITULAR',
      papelSistema: 'USUARIO',
    });
  }

  /** Token inexistente responde 404; `PENDENTE` vencido é gravado como `EXPIRADO` antes (R3). */
  private async buscarConvite(token: string, agora: Date): Promise<ConviteDoToken> {
    const convite = await this.convites.buscarPorToken(token);
    if (!convite) {
      throw new DominioException('NAO_ENCONTRADO', 'Convite não encontrado.');
    }
    if (verificarConviteExpirado(convite, agora)) {
      await this.convites.marcarExpirados(convite.espacoId, [convite.id]);
      return { ...convite, status: 'EXPIRADO' };
    }
    return convite;
  }

  private async montarSolicitante(
    usuario: UsuarioContexto,
    convite: ConviteDoToken,
    agora: Date,
  ): Promise<Solicitante> {
    lancarSeRecusado(avaliarAcessoFinanceiro(usuario.papelSistema));
    const { usuarioId, espacoId } = usuario;
    if (espacoId === null) {
      throw new DominioException('SEM_PERMISSAO');
    }
    const [identidade, membros, conexoes] = await Promise.all([
      this.usuarios.buscarIdentidade(usuarioId),
      this.espacos.listarMembros(espacoId),
      this.conexoes.listar(espacoId, agora),
    ]);
    if (!identidade) {
      throw new DominioException('NAO_AUTENTICADO');
    }
    return {
      usuarioId,
      espacoId,
      email: identidade.email,
      unicoMembroDoEspaco: membros.length === 1,
      temConexaoAtiva: contarConexoesAtivas(conexoes) > 0,
      membroDoEspacoDoConvite: espacoId === convite.espacoId,
    };
  }

  /** Quem não tem conta: cria o usuário com o e-mail do convite, como segundo titular. */
  private async aceitarComUsuarioNovo(
    convite: ConviteDoToken,
    dados: DadosNovoUsuario,
  ): Promise<string> {
    const detalhes: DetalheErro[] = [];
    if (!dados.nome?.trim()) {
      detalhes.push({ campo: 'nome', mensagem: 'Informe o nome.' });
    }
    if (dados.senha === undefined) {
      detalhes.push({ campo: 'senha', mensagem: 'Informe a senha.' });
    }
    lancarSeInvalido(detalhes);
    const senhaHash = await this.senhas.gerarHash(dados.senha as string);
    return this.banco.executar(async (cliente) => {
      const usuarioId = await this.usuarios.criar(
        { nome: (dados.nome as string).trim(), email: normalizarEmail(convite.email), senhaHash },
        cliente,
      );
      await this.espacos.adicionarMembro(convite.espacoId, usuarioId, 'SEGUNDO_TITULAR', cliente);
      await this.registrarAceite(convite, usuarioId, cliente);
      return usuarioId;
    });
  }

  /** Quem já tem conta: o espaço antigo sai com os dados e a auditoria dele, e o usuário entra. */
  private async aceitarMudandoDeEspaco(
    convite: ConviteDoToken,
    solicitante: Solicitante,
  ): Promise<string> {
    await this.banco.executar(async (cliente) => {
      await this.espacoService.apagarEspacoNaTransacao(solicitante.espacoId, cliente);
      await this.espacos.adicionarMembro(
        convite.espacoId,
        solicitante.usuarioId,
        'SEGUNDO_TITULAR',
        cliente,
      );
      await this.registrarAceite(convite, solicitante.usuarioId, cliente);
    });
    return solicitante.usuarioId;
  }

  private async registrarAceite(
    convite: ConviteDoToken,
    usuarioId: string,
    cliente: ClienteBanco,
  ): Promise<void> {
    await this.convites.marcarAceito(convite.espacoId, convite.id, cliente);
    await this.auditoria.registrar(
      convite.espacoId,
      { usuarioId, acao: 'CONVITE_ACEITO', detalhe: normalizarEmail(convite.email) },
      cliente,
    );
  }
}
