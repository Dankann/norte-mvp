import { ESPACO_IDS, USUARIO_IDS } from '@norte/fixtures';
import type { UsuarioContexto } from '../comum/usuario-contexto.js';
import type { ExclusaoContaService } from './exclusao-conta.service.js';
import { BancoEspaco } from './testes/banco-espaco.js';

const CAMILA: UsuarioContexto = {
  usuarioId: USUARIO_IDS.camila,
  papelSistema: 'USUARIO',
  espacoId: ESPACO_IDS.camila,
  papelEspaco: 'TITULAR',
};
const RODRIGO: UsuarioContexto = {
  usuarioId: USUARIO_IDS.rodrigo,
  papelSistema: 'USUARIO',
  espacoId: ESPACO_IDS.rodrigo,
  papelEspaco: 'TITULAR',
};
const LETICIA: UsuarioContexto = {
  usuarioId: USUARIO_IDS.leticia,
  papelSistema: 'USUARIO',
  espacoId: ESPACO_IDS.rodrigo,
  papelEspaco: 'SEGUNDO_TITULAR',
};

let banco: BancoEspaco;
let service: ExclusaoContaService;

beforeEach(() => {
  banco = new BancoEspaco();
  service = banco.criarExclusaoContaService();
});

describe('DELETE /me (R15)', () => {
  it('o administrador recebe 403 SEM_PERMISSAO e nada é apagado', async () => {
    const admin: UsuarioContexto = {
      usuarioId: USUARIO_IDS.admin,
      papelSistema: 'ADMIN',
      espacoId: null,
      papelEspaco: null,
    };
    await expect(service.excluir(admin)).rejects.toMatchObject({ codigo: 'SEM_PERMISSAO' });
    expect(banco.registro).toEqual([]);
    expect(banco.usuarios.some((u) => u.id === USUARIO_IDS.admin)).toBe(true);
  });

  describe('único membro do espaço', () => {
    beforeEach(() => {
      banco.adicionarConexao(ESPACO_IDS.camila, USUARIO_IDS.camila, { id: 'solario' });
      banco.adicionarConexao(ESPACO_IDS.camila, USUARIO_IDS.camila, {
        id: 'revogada',
        status: 'REVOGADA',
      });
      banco.adicionarDadosDoEspaco(ESPACO_IDS.camila);
      banco.adicionarConvite(ESPACO_IDS.camila, 'nova@norte.example');
    });

    it('apaga as conexões, os dados, os convites, a auditoria, o espaço e o usuário, numa transação', async () => {
      await service.excluir(CAMILA);
      expect(banco.registro).toEqual([
        'transacao:inicio',
        'tx:conexao.excluirPorInteiro:solario',
        'tx:conexao.excluirPorInteiro:revogada',
        'tx:alerta.apagarDoEspaco',
        'tx:envelope.apagarDoEspaco',
        'tx:convite.apagarDoEspaco',
        'tx:auditoria.apagarDoEspaco',
        'tx:espaco.apagar',
        'tx:auditoria.anonimizar',
        'tx:usuario.apagar',
        'transacao:fim',
      ]);
      expect(banco.espacos.some((e) => e.id === ESPACO_IDS.camila)).toBe(false);
      expect(banco.usuarios.some((u) => u.id === USUARIO_IDS.camila)).toBe(false);
      expect(banco.conexoes.filter((c) => c.espacoId === ESPACO_IDS.camila)).toEqual([]);
      expect(banco.convites.filter((c) => c.espacoId === ESPACO_IDS.camila)).toEqual([]);
    });

    it('não grava CONTA_EXCLUIDA e a auditoria do espaço sai junto', async () => {
      await service.excluir(CAMILA);
      expect(banco.auditoria.filter((r) => r.espacoId === ESPACO_IDS.camila)).toEqual([]);
      expect(banco.auditoria.some((r) => r.acao === 'CONTA_EXCLUIDA')).toBe(false);
    });
  });

  describe('havia outro membro', () => {
    beforeEach(() => {
      banco.adicionarConexao(ESPACO_IDS.rodrigo, USUARIO_IDS.rodrigo, { id: 'timbira-rodrigo' });
      banco.adicionarConexao(ESPACO_IDS.rodrigo, USUARIO_IDS.leticia, { id: 'solario-leticia' });
      banco.adicionarConexao(ESPACO_IDS.rodrigo, USUARIO_IDS.leticia, { id: 'trocado-leticia' });
      banco.auditoria.push(
        {
          espacoId: ESPACO_IDS.rodrigo,
          usuarioId: USUARIO_IDS.leticia,
          acao: 'CONEXAO_CRIADA',
          detalhe: 'Banco Solário',
        },
        {
          espacoId: ESPACO_IDS.rodrigo,
          usuarioId: USUARIO_IDS.rodrigo,
          acao: 'CONEXAO_CRIADA',
          detalhe: 'Banco Timbira',
        },
      );
    });

    it('segundo titular sai: as conexões dele saem por inteiro, sem REVOGADA e sem CONEXAO_REVOGADA', async () => {
      await service.excluir(LETICIA);
      expect(banco.conexoes.map((c) => [c.id, c.status])).toEqual([['timbira-rodrigo', 'ATIVA']]);
      expect(banco.auditoria.some((r) => r.acao === 'CONEXAO_REVOGADA')).toBe(false);
      expect(banco.registro).toEqual([
        'transacao:inicio',
        'tx:conexao.excluirPorInteiro:solario-leticia',
        'tx:conexao.excluirPorInteiro:trocado-leticia',
        'tx:membro.remover',
        'tx:auditoria.anonimizar',
        'tx:auditoria:CONTA_EXCLUIDA',
        'tx:usuario.apagar',
        'transacao:fim',
        `alertas.recalcular:${ESPACO_IDS.rodrigo}`,
      ]);
    });

    it('grava CONTA_EXCLUIDA no espaço e deixa nulo o usuario_id dos registros de quem saiu', async () => {
      await service.excluir(LETICIA);
      expect(banco.auditoria).toEqual([
        {
          espacoId: ESPACO_IDS.rodrigo,
          usuarioId: null,
          acao: 'CONEXAO_CRIADA',
          detalhe: 'Banco Solário',
        },
        {
          espacoId: ESPACO_IDS.rodrigo,
          usuarioId: USUARIO_IDS.rodrigo,
          acao: 'CONEXAO_CRIADA',
          detalhe: 'Banco Timbira',
        },
        {
          espacoId: ESPACO_IDS.rodrigo,
          usuarioId: null,
          acao: 'CONTA_EXCLUIDA',
          detalhe: 'Letícia Pires',
        },
      ]);
    });

    it('o espaço continua com o titular, sem promoção', async () => {
      await service.excluir(LETICIA);
      expect(banco.membros.filter((m) => m.espacoId === ESPACO_IDS.rodrigo)).toEqual([
        { espacoId: ESPACO_IDS.rodrigo, usuarioId: USUARIO_IDS.rodrigo, papel: 'TITULAR' },
      ]);
      expect(banco.registro).not.toContain('tx:membro.promover');
    });

    it('titular sai: o segundo titular passa a ser TITULAR', async () => {
      await service.excluir(RODRIGO);
      expect(banco.membros.filter((m) => m.espacoId === ESPACO_IDS.rodrigo)).toEqual([
        { espacoId: ESPACO_IDS.rodrigo, usuarioId: USUARIO_IDS.leticia, papel: 'TITULAR' },
      ]);
      expect(banco.registro).toContain('tx:membro.promover');
      expect(banco.conexoes.map((c) => c.id)).toEqual(['solario-leticia', 'trocado-leticia']);
      expect(banco.espacos.some((e) => e.id === ESPACO_IDS.rodrigo)).toBe(true);
    });

    it('apaga também a conexão REVOGADA que ficou num espaço de onde ele foi removido', async () => {
      banco.adicionarConexao(ESPACO_IDS.camila, USUARIO_IDS.leticia, {
        id: 'de-espaco-antigo',
        status: 'REVOGADA',
      });
      await service.excluir(LETICIA);
      expect(banco.conexoes.some((c) => c.id === 'de-espaco-antigo')).toBe(false);
    });
  });
});
