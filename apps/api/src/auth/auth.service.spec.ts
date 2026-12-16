import { JwtService } from '@nestjs/jwt';
import { VALIDADE_TOKEN_HORAS, type StatusUsuario, type TokenPayload } from '@norte/domain';
import { AuthService } from './auth.service.js';
import type { SenhaService } from './senha.service.js';
import type {
  CredencialUsuario,
  NovoUsuarioComEspaco,
  UsuarioRepository,
} from './usuario.repository.js';

/** Dublê em memória com o contrato do repository de usuários. */
class UsuarioRepositoryEmMemoria {
  readonly criados: NovoUsuarioComEspaco[] = [];
  readonly credenciais = new Map<string, CredencialUsuario>();
  emailEmCorrida: string | null = null;

  async existeEmail(email: string): Promise<boolean> {
    return this.credenciais.has(email);
  }

  async criarComEspaco(novo: NovoUsuarioComEspaco) {
    if (novo.email === this.emailEmCorrida) {
      return null;
    }
    this.criados.push(novo);
    return {
      usuarioId: `usuario-${this.criados.length}`,
      espacoId: `espaco-${this.criados.length}`,
    };
  }

  async buscarCredencialPorEmail(email: string): Promise<CredencialUsuario | null> {
    return this.credenciais.get(email) ?? null;
  }

  async buscarMe() {
    return null;
  }
}

const senhas: SenhaService = {
  gerarHash: async (senha) => `hash:${senha}`,
  conferir: async (hash, senha) => hash === `hash:${senha}`,
};

function credencial(status: StatusUsuario, papelSistema: 'USUARIO' | 'ADMIN' = 'USUARIO') {
  return {
    id: papelSistema === 'ADMIN' ? 'admin' : 'marcos',
    senhaHash: 'hash:senha-correta',
    status,
    papelSistema,
    membro: papelSistema === 'ADMIN' ? null : { espacoId: 'espaco-marcos', papel: 'TITULAR' },
  } satisfies CredencialUsuario;
}

describe('AuthService', () => {
  const jwt = new JwtService({
    secret: 'segredo-de-teste',
    signOptions: { expiresIn: VALIDADE_TOKEN_HORAS * 60 * 60 },
  });
  let usuarios: UsuarioRepositoryEmMemoria;
  let service: AuthService;

  beforeEach(() => {
    usuarios = new UsuarioRepositoryEmMemoria();
    service = new AuthService(usuarios as unknown as UsuarioRepository, senhas, jwt);
  });

  async function lerToken(token: string) {
    return jwt.verifyAsync<TokenPayload & { iat: number; exp: number }>(token);
  }

  it('cadastro de "Camila Duarte" cria o espaço "Espaço de Camila" com ela como titular', async () => {
    const { token } = await service.cadastrar({
      nome: 'Camila Duarte',
      email: 'Camila@Norte.Example',
      senha: 'senha-forte',
    });
    expect(usuarios.criados).toEqual([
      {
        nome: 'Camila Duarte',
        email: 'camila@norte.example',
        senhaHash: 'hash:senha-forte',
        nomeEspaco: 'Espaço de Camila',
      },
    ]);
    expect(await lerToken(token)).toMatchObject({
      sub: 'usuario-1',
      espacoId: 'espaco-1',
      papelEspaco: 'TITULAR',
      papelSistema: 'USUARIO',
    });
  });

  it('emite o token com validade de 8 horas', async () => {
    const { token } = await service.cadastrar({
      nome: 'Camila Duarte',
      email: 'camila@norte.example',
      senha: 'senha-forte',
    });
    const { iat, exp } = await lerToken(token);
    expect(exp - iat).toBe(8 * 60 * 60);
  });

  it('recusa e-mail já cadastrado com 409 CONFLITO, sem diferenciar caixa', async () => {
    usuarios.credenciais.set('marcos@norte.example', credencial('ATIVO'));
    await expect(
      service.cadastrar({ nome: 'Marcos', email: 'MARCOS@norte.example', senha: 'senha-forte' }),
    ).rejects.toMatchObject({ codigo: 'CONFLITO' });
    expect(usuarios.criados).toHaveLength(0);
  });

  it('responde 409 CONFLITO quando o banco recusa o e-mail numa corrida de cadastros', async () => {
    usuarios.emailEmCorrida = 'camila@norte.example';
    await expect(
      service.cadastrar({ nome: 'Camila', email: 'camila@norte.example', senha: 'senha-forte' }),
    ).rejects.toMatchObject({ codigo: 'CONFLITO' });
  });

  it('login devolve token com o espaço e o papel do usuário', async () => {
    usuarios.credenciais.set('marcos@norte.example', credencial('ATIVO'));
    const { token } = await service.entrar({
      email: ' Marcos@Norte.example ',
      senha: 'senha-correta',
    });
    expect(await lerToken(token)).toMatchObject({
      sub: 'marcos',
      espacoId: 'espaco-marcos',
      papelEspaco: 'TITULAR',
      papelSistema: 'USUARIO',
    });
  });

  it('login do administrador devolve token com espaço e papel nulos', async () => {
    usuarios.credenciais.set('admin@norte.example', credencial('ATIVO', 'ADMIN'));
    const { token } = await service.entrar({
      email: 'admin@norte.example',
      senha: 'senha-correta',
    });
    expect(await lerToken(token)).toMatchObject({
      sub: 'admin',
      espacoId: null,
      papelEspaco: null,
      papelSistema: 'ADMIN',
    });
  });

  it('recusa o login de usuário bloqueado com 401', async () => {
    usuarios.credenciais.set('marcos@norte.example', credencial('BLOQUEADO'));
    await expect(
      service.entrar({ email: 'marcos@norte.example', senha: 'senha-correta' }),
    ).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' });
  });

  it('recusa senha errada com 401', async () => {
    usuarios.credenciais.set('marcos@norte.example', credencial('ATIVO'));
    await expect(
      service.entrar({ email: 'marcos@norte.example', senha: 'senha-errada' }),
    ).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO', message: 'E-mail ou senha inválidos.' });
  });

  it('recusa e-mail desconhecido com 401 e a mesma mensagem', async () => {
    await expect(
      service.entrar({ email: 'ninguem@norte.example', senha: 'senha-correta' }),
    ).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO', message: 'E-mail ou senha inválidos.' });
  });
});
