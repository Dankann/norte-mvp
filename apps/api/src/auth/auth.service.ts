import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  avaliarLogin,
  montarNomeEspaco,
  normalizarEmail,
  type CadastroRequisicao,
  type LoginRequisicao,
  type MeResposta,
  type TokenPayload,
  type TokenResposta,
} from '@norte/domain';
import { DominioException, lancarSeRecusado } from '../comum/dominio.exception.js';
import { SenhaService } from './senha.service.js';
import { UsuarioRepository, type SessaoUsuario } from './usuario.repository.js';

const MENSAGEM_EMAIL_CADASTRADO = 'Este e-mail já está cadastrado.';
const MENSAGEM_CREDENCIAL_INVALIDA = 'E-mail ou senha inválidos.';

@Injectable()
export class AuthService {
  constructor(
    private readonly usuarios: UsuarioRepository,
    private readonly senhas: SenhaService,
    private readonly jwt: JwtService,
  ) {}

  /** Cria o usuário e o espaço Free "Espaço de <primeiro nome>", com o usuário como titular. */
  async cadastrar(dados: CadastroRequisicao): Promise<TokenResposta> {
    const email = normalizarEmail(dados.email);
    if (await this.usuarios.existeEmail(email)) {
      throw new DominioException('CONFLITO', MENSAGEM_EMAIL_CADASTRADO);
    }
    const criado = await this.usuarios.criarComEspaco({
      nome: dados.nome.trim(),
      email,
      senhaHash: await this.senhas.gerarHash(dados.senha),
      nomeEspaco: montarNomeEspaco(dados.nome),
    });
    if (!criado) {
      throw new DominioException('CONFLITO', MENSAGEM_EMAIL_CADASTRADO);
    }
    return this.emitirToken({
      sub: criado.usuarioId,
      espacoId: criado.espacoId,
      papelEspaco: 'TITULAR',
      papelSistema: 'USUARIO',
    });
  }

  /** Credencial errada e usuário `BLOQUEADO` respondem o mesmo 401. */
  async entrar(dados: LoginRequisicao): Promise<TokenResposta> {
    const usuario = await this.usuarios.buscarCredencialPorEmail(normalizarEmail(dados.email));
    if (!usuario || !(await this.senhas.conferir(usuario.senhaHash, dados.senha))) {
      throw new DominioException('NAO_AUTENTICADO', MENSAGEM_CREDENCIAL_INVALIDA);
    }
    lancarSeRecusado(avaliarLogin(usuario.status));
    return this.emitirToken(this.montarPayload(usuario.id, usuario));
  }

  async obterMe(usuarioId: string): Promise<MeResposta> {
    const me = await this.usuarios.buscarMe(usuarioId);
    if (!me) {
      throw new DominioException('NAO_AUTENTICADO');
    }
    return me;
  }

  /** Payload `{ sub, espacoId, papelEspaco, papelSistema }`; nulos de espaço para o administrador. */
  montarPayload(usuarioId: string, sessao: SessaoUsuario): TokenPayload {
    const membro = sessao.papelSistema === 'ADMIN' ? null : sessao.membro;
    return {
      sub: usuarioId,
      espacoId: membro?.espacoId ?? null,
      papelEspaco: membro?.papel ?? null,
      papelSistema: sessao.papelSistema,
    };
  }

  async emitirToken(payload: TokenPayload): Promise<TokenResposta> {
    return { token: await this.jwt.signAsync({ ...payload }) };
  }
}
