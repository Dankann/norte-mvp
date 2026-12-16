import { describe, expect, it } from 'vitest';
import {
  avaliarAcessoAdmin,
  avaliarAcessoFinanceiro,
  avaliarLogin,
  avaliarSessao,
  TAMANHO_MINIMO_SENHA,
  VALIDADE_TOKEN_HORAS,
  validarSenha,
} from './acesso.js';
import type { TokenPayload } from './contratos/comum.js';

const usuario: TokenPayload = {
  sub: 'u',
  espacoId: 'e',
  papelEspaco: 'TITULAR',
  papelSistema: 'USUARIO',
};
const admin: TokenPayload = { sub: 'a', espacoId: null, papelEspaco: null, papelSistema: 'ADMIN' };

describe('senha e token', () => {
  it('senha tem no minimo 8 caracteres', () => {
    expect(TAMANHO_MINIMO_SENHA).toBe(8);
    expect(validarSenha('12345678')).toBe(true);
    expect(validarSenha('1234567')).toBe(false);
  });

  it('o token vale 8 horas', () => {
    expect(VALIDADE_TOKEN_HORAS).toBe(8);
  });
});

describe('login', () => {
  it('usuario BLOQUEADO recebe NAO_AUTENTICADO', () => {
    expect(avaliarLogin('BLOQUEADO')?.codigo).toBe('NAO_AUTENTICADO');
  });

  it('usuario ATIVO entra', () => {
    expect(avaliarLogin('ATIVO')).toBeNull();
  });
});

describe('guard', () => {
  it('usuario bloqueado recebe 401 mesmo com token valido', () => {
    expect(
      avaliarSessao({ payload: usuario, status: 'BLOQUEADO', membroDoEspacoDoToken: true })?.codigo,
    ).toBe('NAO_AUTENTICADO');
  });

  it('usuario fora do espaco do token recebe 401', () => {
    expect(
      avaliarSessao({ payload: usuario, status: 'ATIVO', membroDoEspacoDoToken: false })?.codigo,
    ).toBe('NAO_AUTENTICADO');
  });

  it('usuario ativo e membro passa', () => {
    expect(
      avaliarSessao({ payload: usuario, status: 'ATIVO', membroDoEspacoDoToken: true }),
    ).toBeNull();
  });

  it('para o administrador o guard confere so o status', () => {
    expect(
      avaliarSessao({ payload: admin, status: 'ATIVO', membroDoEspacoDoToken: false }),
    ).toBeNull();
    expect(
      avaliarSessao({ payload: admin, status: 'BLOQUEADO', membroDoEspacoDoToken: false })?.codigo,
    ).toBe('NAO_AUTENTICADO');
  });
});

describe('acesso por papel', () => {
  it('administrador recebe SEM_PERMISSAO em rota financeira', () => {
    expect(avaliarAcessoFinanceiro('ADMIN')?.codigo).toBe('SEM_PERMISSAO');
    expect(avaliarAcessoFinanceiro('USUARIO')).toBeNull();
  });

  it('usuario comum recebe SEM_PERMISSAO em rota /admin', () => {
    expect(avaliarAcessoAdmin('USUARIO')?.codigo).toBe('SEM_PERMISSAO');
    expect(avaliarAcessoAdmin('ADMIN')).toBeNull();
  });
});
