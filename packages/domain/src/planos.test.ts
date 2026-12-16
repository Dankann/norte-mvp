import { describe, expect, it } from 'vitest';
import { MENSAGEM_LIMITE_CONEXOES } from './erros.js';
import {
  avaliarAlteracaoUsuarioAdmin,
  contarConexoesAtivas,
  LIMITE_CONEXOES_ATIVAS_FREE,
  MAXIMO_MEMBROS_ESPACO,
  obterLimiteConexoesAtivas,
  permitirConvite,
  permitirNovaConexaoAtiva,
  recusarLimiteConexoes,
  validarAlteracaoUsuarioAdmin,
} from './planos.js';

describe('R2: limite de conexoes do plano Free', () => {
  it('Free aceita ate 2 conexoes ativas e Norte+ nao tem limite', () => {
    expect(LIMITE_CONEXOES_ATIVAS_FREE).toBe(2);
    expect(obterLimiteConexoesAtivas('FREE')).toBe(2);
    expect(obterLimiteConexoesAtivas('NORTE_PLUS')).toBeNull();
  });

  it('recusa a terceira conexao em espaco Free com 2 ativas', () => {
    expect(permitirNovaConexaoAtiva('FREE', 2)).toBe(false);
  });

  it('aceita a nova conexao em espaco Free com 1 ativa', () => {
    expect(permitirNovaConexaoAtiva('FREE', 1)).toBe(true);
  });

  it('Norte+ aceita conexao mesmo com muitas ativas', () => {
    expect(permitirNovaConexaoAtiva('NORTE_PLUS', 10)).toBe(true);
  });

  it('EXPIRADA e REVOGADA nao contam como ativas', () => {
    expect(
      contarConexoesAtivas([{ status: 'ATIVA' }, { status: 'EXPIRADA' }, { status: 'REVOGADA' }]),
    ).toBe(1);
  });

  it('Marcos com uma das duas EXPIRADA tem 1 ativa e pode conectar', () => {
    const ativas = contarConexoesAtivas([{ status: 'ATIVA' }, { status: 'EXPIRADA' }]);
    expect(permitirNovaConexaoAtiva('FREE', ativas)).toBe(true);
  });

  it('a recusa e LIMITE_PLANO e indica o Norte+', () => {
    const recusa = recusarLimiteConexoes();
    expect(recusa.codigo).toBe('LIMITE_PLANO');
    expect(recusa.mensagem).toBe(MENSAGEM_LIMITE_CONEXOES);
    expect(recusa.mensagem).toContain('Norte+');
  });
});

describe('R3: convite por plano', () => {
  it('so o Norte+ convida', () => {
    expect(permitirConvite('NORTE_PLUS')).toBe(true);
    expect(permitirConvite('FREE')).toBe(false);
  });

  it('um espaco tem no maximo dois membros', () => {
    expect(MAXIMO_MEMBROS_ESPACO).toBe(2);
  });
});

describe('PATCH /admin/usuarios/{id}', () => {
  it('pede status ou plano', () => {
    expect(avaliarAlteracaoUsuarioAdmin('USUARIO', {})?.codigo).toBe('ENTRADA_INVALIDA');
  });

  it('plano de um administrador responde CONFLITO', () => {
    expect(avaliarAlteracaoUsuarioAdmin('ADMIN', { plano: 'NORTE_PLUS' })?.codigo).toBe('CONFLITO');
  });

  it('bloquear um usuario ou mudar o plano dele e aceito', () => {
    expect(avaliarAlteracaoUsuarioAdmin('USUARIO', { status: 'BLOQUEADO' })).toBeNull();
    expect(avaliarAlteracaoUsuarioAdmin('USUARIO', { plano: 'FREE' })).toBeNull();
  });
});

describe('validarAlteracaoUsuarioAdmin', () => {
  it('sem status nem plano, aponta os dois campos', () => {
    expect(validarAlteracaoUsuarioAdmin({}).map((detalhe) => detalhe.campo)).toEqual([
      'status',
      'plano',
    ]);
  });

  it('com um dos dois campos, passa', () => {
    expect(validarAlteracaoUsuarioAdmin({ plano: 'FREE' })).toEqual([]);
    expect(validarAlteracaoUsuarioAdmin({ status: 'BLOQUEADO' })).toEqual([]);
  });
});
