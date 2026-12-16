import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RotaAdmin, RotaFinanceira, SoTitular } from './acesso.decorator.js';
import { PapelGuard } from './papel.guard.js';
import type { UsuarioContexto } from './usuario-contexto.js';

@RotaFinanceira()
class ControladorFinanceiro {
  listar(): void {}

  @SoTitular()
  convidar(): void {}
}

@RotaAdmin()
class ControladorAdmin {
  listar(): void {}
}

const ADMIN: UsuarioContexto = {
  usuarioId: 'admin',
  papelSistema: 'ADMIN',
  espacoId: null,
  papelEspaco: null,
};
const TITULAR: UsuarioContexto = {
  usuarioId: 'rodrigo',
  papelSistema: 'USUARIO',
  espacoId: 'espaco-rodrigo',
  papelEspaco: 'TITULAR',
};
const SEGUNDO_TITULAR: UsuarioContexto = {
  ...TITULAR,
  usuarioId: 'leticia',
  papelEspaco: 'SEGUNDO_TITULAR',
};

function criarContexto(
  usuario: UsuarioContexto,
  classe: new () => object,
  rota: string,
): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ usuario }) }),
    getHandler: () => (classe.prototype as Record<string, unknown>)[rota],
    getClass: () => classe,
  } as unknown as ExecutionContext;
}

describe('PapelGuard', () => {
  const guard = new PapelGuard(new Reflector());

  function verificar(usuario: UsuarioContexto, classe: new () => object, rota: string) {
    return () => guard.canActivate(criarContexto(usuario, classe, rota));
  }

  it('responde 403 ao administrador em rota financeira', () => {
    expect(verificar(ADMIN, ControladorFinanceiro, 'listar')).toThrow(
      expect.objectContaining({ codigo: 'SEM_PERMISSAO' }),
    );
  });

  it('deixa o membro do espaço usar a rota financeira', () => {
    expect(verificar(SEGUNDO_TITULAR, ControladorFinanceiro, 'listar')()).toBe(true);
  });

  it('responde 403 ao usuário comum em rota /admin', () => {
    expect(verificar(TITULAR, ControladorAdmin, 'listar')).toThrow(
      expect.objectContaining({ codigo: 'SEM_PERMISSAO' }),
    );
  });

  it('deixa o administrador usar a rota /admin', () => {
    expect(verificar(ADMIN, ControladorAdmin, 'listar')()).toBe(true);
  });

  it('responde 403 ao segundo titular em rota só do titular', () => {
    expect(verificar(SEGUNDO_TITULAR, ControladorFinanceiro, 'convidar')).toThrow(
      expect.objectContaining({ codigo: 'SEM_PERMISSAO' }),
    );
  });

  it('responde 403 ao administrador em rota só do titular', () => {
    expect(verificar(ADMIN, ControladorFinanceiro, 'convidar')).toThrow(
      expect.objectContaining({ codigo: 'SEM_PERMISSAO' }),
    );
  });

  it('deixa o titular usar a rota só do titular', () => {
    expect(verificar(TITULAR, ControladorFinanceiro, 'convidar')()).toBe(true);
  });
});
