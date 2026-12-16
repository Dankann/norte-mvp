import { describe, expect, it } from 'vitest';
import { MENSAGEM_LIMITE_CONVITE } from './erros.js';
import {
  avaliarAceiteConvite,
  avaliarCriacaoConvite,
  avaliarRemocaoMembro,
  calcularExpiracaoConvite,
  decidirExclusaoConta,
  montarNomeEspaco,
  normalizarEmail,
  obterPrimeiroNome,
  VALIDADE_CONVITE_DIAS,
  validarAceiteNovoUsuario,
  verificarConviteExpirado,
} from './espaco.js';

describe('nome do espaco', () => {
  it('"Camila Duarte" gera "Espaço de Camila"', () => {
    expect(montarNomeEspaco('Camila Duarte')).toBe('Espaço de Camila');
  });

  it('o primeiro nome ignora espacos extras', () => {
    expect(obterPrimeiroNome('  Letícia   Pires ')).toBe('Letícia');
  });

  it('normaliza e-mail para comparar', () => {
    expect(normalizarEmail(' Leticia@Norte.Example ')).toBe('leticia@norte.example');
  });
});

describe('R3: validade do convite', () => {
  it('o convite vale 7 dias a partir da criacao', () => {
    expect(VALIDADE_CONVITE_DIAS).toBe(7);
    expect(calcularExpiracaoConvite('2026-12-15T15:00:00.000Z')).toBe('2026-12-22T15:00:00.000Z');
  });

  it('convite PENDENTE com expira_em no passado esta expirado', () => {
    expect(
      verificarConviteExpirado(
        { status: 'PENDENTE', expiraEm: '2026-12-22T15:00:00.000Z' },
        '2026-12-22T15:00:00.001Z',
      ),
    ).toBe(true);
  });

  it('convite PENDENTE no prazo ou ja ACEITO nao passa para EXPIRADO', () => {
    expect(
      verificarConviteExpirado(
        { status: 'PENDENTE', expiraEm: '2026-12-22T15:00:00.000Z' },
        '2026-12-20T00:00:00.000Z',
      ),
    ).toBe(false);
    expect(
      verificarConviteExpirado(
        { status: 'ACEITO', expiraEm: '2026-12-01T00:00:00.000Z' },
        '2026-12-20T00:00:00.000Z',
      ),
    ).toBe(false);
  });
});

describe('R3: POST /espaco/convites', () => {
  const valido = {
    papelSolicitante: 'TITULAR' as const,
    plano: 'NORTE_PLUS' as const,
    quantidadeMembros: 1,
    temConvitePendente: false,
  };

  it('quem pede nao e o titular: SEM_PERMISSAO', () => {
    expect(avaliarCriacaoConvite({ ...valido, papelSolicitante: 'SEGUNDO_TITULAR' })?.codigo).toBe(
      'SEM_PERMISSAO',
    );
  });

  it('espaco Free: LIMITE_PLANO com a mensagem do Norte+', () => {
    expect(avaliarCriacaoConvite({ ...valido, plano: 'FREE' })).toEqual({
      codigo: 'LIMITE_PLANO',
      mensagem: MENSAGEM_LIMITE_CONVITE,
    });
  });

  it('espaco ja tem dois membros: CONFLITO', () => {
    expect(avaliarCriacaoConvite({ ...valido, quantidadeMembros: 2 })?.codigo).toBe('CONFLITO');
  });

  it('espaco ja tem convite PENDENTE: CONFLITO', () => {
    expect(avaliarCriacaoConvite({ ...valido, temConvitePendente: true })?.codigo).toBe('CONFLITO');
  });

  it('caso valido nao tem recusa', () => {
    expect(avaliarCriacaoConvite(valido)).toBeNull();
  });
});

describe('R3: POST /convites/{token}/aceitar', () => {
  const convite = { status: 'PENDENTE' as const, email: 'leticia@norte.example' };
  const solicitante = {
    email: 'leticia@norte.example',
    unicoMembroDoEspaco: true,
    temConexaoAtiva: false,
    membroDoEspacoDoConvite: false,
  };

  it('convite EXPIRADO ou ACEITO: CONFLITO', () => {
    for (const status of ['EXPIRADO', 'ACEITO'] as const) {
      const resultado = avaliarAceiteConvite({
        convite: { ...convite, status },
        solicitante: null,
        emailDoConviteJaCadastrado: false,
      });
      expect(resultado).toMatchObject({ recusa: { codigo: 'CONFLITO' } });
    }
  });

  it('quem nao tem conta e envia nome e senha vira segundo titular', () => {
    expect(
      avaliarAceiteConvite({ convite, solicitante: null, emailDoConviteJaCadastrado: false }),
    ).toEqual({
      acao: 'CRIAR_USUARIO',
    });
  });

  it('sem token de acesso, e-mail do convite ja cadastrado: CONFLITO', () => {
    expect(
      avaliarAceiteConvite({ convite, solicitante: null, emailDoConviteJaCadastrado: true }),
    ).toMatchObject({
      recusa: { codigo: 'CONFLITO' },
    });
  });

  it('quem ja tem conta, e unico membro e nao tem conexao ATIVA muda de espaco', () => {
    expect(
      avaliarAceiteConvite({ convite, solicitante, emailDoConviteJaCadastrado: true }),
    ).toEqual({
      acao: 'MUDAR_DE_ESPACO',
    });
  });

  it('quem ja tem conta e nao e o unico membro: CONFLITO', () => {
    expect(
      avaliarAceiteConvite({
        convite,
        solicitante: { ...solicitante, unicoMembroDoEspaco: false },
        emailDoConviteJaCadastrado: true,
      }),
    ).toMatchObject({ recusa: { codigo: 'CONFLITO' } });
  });

  it('quem ja tem conta e tem conexao ATIVA: CONFLITO', () => {
    expect(
      avaliarAceiteConvite({
        convite,
        solicitante: { ...solicitante, temConexaoAtiva: true },
        emailDoConviteJaCadastrado: true,
      }),
    ).toMatchObject({ recusa: { codigo: 'CONFLITO' } });
  });

  it('quem ja tem conta com e-mail diferente do convite: SEM_PERMISSAO', () => {
    expect(
      avaliarAceiteConvite({
        convite,
        solicitante: { ...solicitante, email: 'marcos@norte.example' },
        emailDoConviteJaCadastrado: true,
      }),
    ).toMatchObject({ recusa: { codigo: 'SEM_PERMISSAO' } });
  });

  it('quem ja e membro do espaco do convite: CONFLITO, para nao apagar o proprio espaco', () => {
    expect(
      avaliarAceiteConvite({
        convite,
        solicitante: { ...solicitante, membroDoEspacoDoConvite: true },
        emailDoConviteJaCadastrado: true,
      }),
    ).toMatchObject({ recusa: { codigo: 'CONFLITO' } });
  });

  it('compara o e-mail sem diferenciar caixa', () => {
    expect(
      avaliarAceiteConvite({
        convite,
        solicitante: { ...solicitante, email: 'Leticia@Norte.example' },
        emailDoConviteJaCadastrado: true,
      }),
    ).toEqual({ acao: 'MUDAR_DE_ESPACO' });
  });
});

describe('DELETE /espaco/membros/{usuarioId}', () => {
  it('so o titular remove', () => {
    expect(
      avaliarRemocaoMembro({ papelSolicitante: 'SEGUNDO_TITULAR', papelAlvo: 'TITULAR' })?.codigo,
    ).toBe('SEM_PERMISSAO');
  });

  it('alvo fora do espaco: NAO_ENCONTRADO', () => {
    expect(avaliarRemocaoMembro({ papelSolicitante: 'TITULAR', papelAlvo: null })?.codigo).toBe(
      'NAO_ENCONTRADO',
    );
  });

  it('o titular nao remove a si mesmo: CONFLITO', () => {
    expect(
      avaliarRemocaoMembro({ papelSolicitante: 'TITULAR', papelAlvo: 'TITULAR' })?.codigo,
    ).toBe('CONFLITO');
  });

  it('o titular remove o segundo titular', () => {
    expect(
      avaliarRemocaoMembro({ papelSolicitante: 'TITULAR', papelAlvo: 'SEGUNDO_TITULAR' }),
    ).toBeNull();
  });
});

describe('R15: DELETE /me', () => {
  it('o administrador recebe SEM_PERMISSAO', () => {
    expect(
      decidirExclusaoConta({ papelSistema: 'ADMIN', papelEspaco: null, quantidadeMembros: 0 }),
    ).toMatchObject({
      recusa: { codigo: 'SEM_PERMISSAO' },
    });
  });

  it('unico membro: apaga o espaco inteiro', () => {
    expect(
      decidirExclusaoConta({
        papelSistema: 'USUARIO',
        papelEspaco: 'TITULAR',
        quantidadeMembros: 1,
      }),
    ).toEqual({
      modo: 'APAGAR_ESPACO',
    });
  });

  it('titular com segundo titular: sai e promove o outro membro', () => {
    expect(
      decidirExclusaoConta({
        papelSistema: 'USUARIO',
        papelEspaco: 'TITULAR',
        quantidadeMembros: 2,
      }),
    ).toEqual({
      modo: 'SAIR_DO_ESPACO',
      promoverOutroMembro: true,
    });
  });

  it('segundo titular: sai sem promover ninguem', () => {
    expect(
      decidirExclusaoConta({
        papelSistema: 'USUARIO',
        papelEspaco: 'SEGUNDO_TITULAR',
        quantidadeMembros: 2,
      }),
    ).toEqual({ modo: 'SAIR_DO_ESPACO', promoverOutroMembro: false });
  });
});

describe('validarAceiteNovoUsuario', () => {
  it('exige nome e senha de quem aceita sem conta', () => {
    expect(validarAceiteNovoUsuario({})).toEqual([
      { campo: 'nome', mensagem: 'Informe o nome.' },
      { campo: 'senha', mensagem: 'Informe a senha.' },
    ]);
    expect(validarAceiteNovoUsuario({ nome: '   ', senha: 'segredo-longo' })).toHaveLength(1);
  });

  it('aceita nome e senha preenchidos', () => {
    expect(validarAceiteNovoUsuario({ nome: 'Beatriz', senha: 'segredo-longo' })).toEqual([]);
  });
});
