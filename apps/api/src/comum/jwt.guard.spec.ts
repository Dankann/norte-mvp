import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { TokenPayload } from '@norte/domain';
import type { SessaoUsuario, UsuarioRepository } from '../auth/usuario.repository.js';
import { Publica, PublicaComTokenOpcional } from './acesso.decorator.js';
import { JwtGuard } from './jwt.guard.js';
import type { RequisicaoAutenticada } from './usuario-contexto.js';

const SEGREDO = 'segredo-de-teste';
const ESPACO_A = 'espaco-a';
const ESPACO_B = 'espaco-b';

class ControladorDeTeste {
  @Publica()
  publica(): void {}

  privada(): void {}

  @PublicaComTokenOpcional()
  tokenOpcional(): void {}
}

function criarContexto(requisicao: RequisicaoAutenticada, rota: keyof ControladorDeTeste) {
  return {
    switchToHttp: () => ({ getRequest: () => requisicao }),
    getHandler: () => ControladorDeTeste.prototype[rota],
    getClass: () => ControladorDeTeste,
  } as unknown as ExecutionContext;
}

function criarRequisicao(token?: string): RequisicaoAutenticada {
  return {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  } as RequisicaoAutenticada;
}

describe('JwtGuard', () => {
  const jwt = new JwtService({ secret: SEGREDO });
  let sessoes: Map<string, SessaoUsuario>;
  let guard: JwtGuard;

  const titularDoEspacoA: TokenPayload = {
    sub: 'camila',
    espacoId: ESPACO_A,
    papelEspaco: 'TITULAR',
    papelSistema: 'USUARIO',
  };

  beforeEach(() => {
    sessoes = new Map();
    const usuarios: Pick<UsuarioRepository, 'buscarSessao'> = {
      buscarSessao: async (usuarioId) => sessoes.get(usuarioId) ?? null,
    };
    guard = new JwtGuard(new Reflector(), jwt, usuarios as UsuarioRepository);
  });

  async function autenticar(token?: string, rota: keyof ControladorDeTeste = 'privada') {
    const requisicao = criarRequisicao(token);
    await guard.canActivate(criarContexto(requisicao, rota));
    return requisicao.usuario;
  }

  it('deixa passar a rota marcada como pública sem token', async () => {
    await expect(autenticar(undefined, 'publica')).resolves.toBeUndefined();
  });

  it('responde 401 sem token', async () => {
    await expect(autenticar()).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' });
  });

  it('responde 401 com token assinado por outro segredo', async () => {
    const token = await new JwtService({ secret: 'outro' }).signAsync({ ...titularDoEspacoA });
    sessoes.set('camila', { status: 'ATIVO', papelSistema: 'USUARIO', membro: null });
    await expect(autenticar(token)).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' });
  });

  it('responde 401 com token que não é JWT', async () => {
    await expect(autenticar('nao-e-um-jwt')).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' });
  });

  it('responde 401 com token vencido', async () => {
    const vencido = Math.floor(Date.now() / 1000) - 60;
    const token = await jwt.signAsync({ ...titularDoEspacoA, exp: vencido });
    sessoes.set('camila', {
      status: 'ATIVO',
      papelSistema: 'USUARIO',
      membro: { espacoId: ESPACO_A, papel: 'TITULAR' },
    });
    await expect(autenticar(token)).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' });
  });

  it('responde 401 com payload fora do formato', async () => {
    const token = await jwt.signAsync({ sub: 'camila', papelSistema: 'DONO' });
    await expect(autenticar(token)).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' });
  });

  it('responde 401 quando o usuário do token não existe mais', async () => {
    const token = await jwt.signAsync({ ...titularDoEspacoA });
    await expect(autenticar(token)).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' });
  });

  it('responde 401 para usuário bloqueado', async () => {
    const token = await jwt.signAsync({ ...titularDoEspacoA });
    sessoes.set('camila', {
      status: 'BLOQUEADO',
      papelSistema: 'USUARIO',
      membro: { espacoId: ESPACO_A, papel: 'TITULAR' },
    });
    await expect(autenticar(token)).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' });
  });

  it('responde 401 para usuário que não é mais membro do espaço do token', async () => {
    const token = await jwt.signAsync({ ...titularDoEspacoA });
    sessoes.set('camila', {
      status: 'ATIVO',
      papelSistema: 'USUARIO',
      membro: { espacoId: ESPACO_B, papel: 'TITULAR' },
    });
    await expect(autenticar(token)).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' });
  });

  it('entrega o papel no espaço lido do banco, e não o do token', async () => {
    const token = await jwt.signAsync({ ...titularDoEspacoA, papelEspaco: 'SEGUNDO_TITULAR' });
    sessoes.set('camila', {
      status: 'ATIVO',
      papelSistema: 'USUARIO',
      membro: { espacoId: ESPACO_A, papel: 'TITULAR' },
    });
    await expect(autenticar(token)).resolves.toEqual({
      usuarioId: 'camila',
      papelSistema: 'USUARIO',
      espacoId: ESPACO_A,
      papelEspaco: 'TITULAR',
    });
  });

  it('deixa o administrador passar conferindo só o status, com espaço nulo', async () => {
    const token = await jwt.signAsync({
      sub: 'admin',
      espacoId: null,
      papelEspaco: null,
      papelSistema: 'ADMIN',
    });
    sessoes.set('admin', { status: 'ATIVO', papelSistema: 'ADMIN', membro: null });
    await expect(autenticar(token)).resolves.toEqual({
      usuarioId: 'admin',
      papelSistema: 'ADMIN',
      espacoId: null,
      papelEspaco: null,
    });
  });

  it('responde 401 para administrador bloqueado', async () => {
    const token = await jwt.signAsync({
      sub: 'admin',
      espacoId: null,
      papelEspaco: null,
      papelSistema: 'ADMIN',
    });
    sessoes.set('admin', { status: 'BLOQUEADO', papelSistema: 'ADMIN', membro: null });
    await expect(autenticar(token)).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' });
  });

  it('o token antigo do segundo titular removido responde 401, porque ele ganhou outro espaço', async () => {
    const token = await jwt.signAsync({
      sub: 'leticia',
      espacoId: ESPACO_A,
      papelEspaco: 'SEGUNDO_TITULAR',
      papelSistema: 'USUARIO',
    });
    sessoes.set('leticia', {
      status: 'ATIVO',
      papelSistema: 'USUARIO',
      membro: { espacoId: 'espaco-novo-da-leticia', papel: 'TITULAR' },
    });
    await expect(autenticar(token)).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' });
  });

  describe('rota pública com token opcional (aceite de convite)', () => {
    it('passa sem token e sem usuário', async () => {
      await expect(autenticar(undefined, 'tokenOpcional')).resolves.toBeUndefined();
    });

    it('com token válido entrega o usuário lido do banco', async () => {
      const token = await jwt.signAsync({ ...titularDoEspacoA });
      sessoes.set('camila', {
        status: 'ATIVO',
        papelSistema: 'USUARIO',
        membro: { espacoId: ESPACO_A, papel: 'TITULAR' },
      });
      await expect(autenticar(token, 'tokenOpcional')).resolves.toMatchObject({
        usuarioId: 'camila',
        espacoId: ESPACO_A,
      });
    });

    it('com token inválido responde 401', async () => {
      await expect(autenticar('nao-e-um-jwt', 'tokenOpcional')).rejects.toMatchObject({
        codigo: 'NAO_AUTENTICADO',
      });
    });
  });
});
