import type { TokenPayload } from '@norte/domain';
import { ESPACO_IDS, USUARIO_IDS } from '@norte/fixtures';
import type { MembroContexto, UsuarioContexto } from '../comum/usuario-contexto.js';
import type { ConviteService } from './convite.service.js';
import { AGORA, BEATRIZ, BancoEspaco, ESPACO_BEATRIZ } from './testes/banco-espaco.js';

const CAMILA: MembroContexto = {
  usuarioId: USUARIO_IDS.camila,
  espacoId: ESPACO_IDS.camila,
  papelEspaco: 'TITULAR',
};
const LETICIA: MembroContexto = {
  usuarioId: USUARIO_IDS.leticia,
  espacoId: ESPACO_IDS.rodrigo,
  papelEspaco: 'SEGUNDO_TITULAR',
};
const RODRIGO: MembroContexto = {
  usuarioId: USUARIO_IDS.rodrigo,
  espacoId: ESPACO_IDS.rodrigo,
  papelEspaco: 'TITULAR',
};
const MARCOS: MembroContexto = {
  usuarioId: USUARIO_IDS.marcos,
  espacoId: ESPACO_IDS.marcos,
  papelEspaco: 'TITULAR',
};

function comoUsuario(membro: MembroContexto): UsuarioContexto {
  return { ...membro, papelSistema: 'USUARIO' };
}

const BEATRIZ_LOGADA = comoUsuario({
  usuarioId: BEATRIZ,
  espacoId: ESPACO_BEATRIZ,
  papelEspaco: 'TITULAR',
});

function lerToken(token: string): TokenPayload {
  return JSON.parse(token) as TokenPayload;
}

let banco: BancoEspaco;
let service: ConviteService;

beforeEach(() => {
  banco = new BancoEspaco();
  service = banco.criarConviteService();
});

describe('POST /espaco/convites (R3)', () => {
  it('responde 403 SEM_PERMISSAO quando quem pede não é o titular', async () => {
    await expect(service.criar(LETICIA, 'nova@norte.example', AGORA)).rejects.toMatchObject({
      codigo: 'SEM_PERMISSAO',
    });
  });

  it('responde 403 LIMITE_PLANO em espaço Free, citando o Norte+', async () => {
    await expect(service.criar(MARCOS, 'nova@norte.example', AGORA)).rejects.toMatchObject({
      codigo: 'LIMITE_PLANO',
      message: expect.stringContaining('Norte+'),
    });
  });

  it('responde 409 CONFLITO quando o espaço já tem dois membros', async () => {
    await expect(service.criar(RODRIGO, 'nova@norte.example', AGORA)).rejects.toMatchObject({
      codigo: 'CONFLITO',
    });
  });

  it('responde 409 CONFLITO quando o espaço já tem um convite PENDENTE', async () => {
    banco.adicionarConvite(ESPACO_IDS.camila, 'outra@norte.example');
    await expect(service.criar(CAMILA, 'nova@norte.example', AGORA)).rejects.toMatchObject({
      codigo: 'CONFLITO',
    });
  });

  it('um PENDENTE vencido é gravado como EXPIRADO e não impede o convite novo', async () => {
    const vencido = banco.adicionarConvite(
      ESPACO_IDS.camila,
      'outra@norte.example',
      'PENDENTE',
      '2026-12-14T15:00:00.000Z',
    );
    await service.criar(CAMILA, 'nova@norte.example', AGORA);
    expect(banco.convites.find((c) => c.id === vencido.id)?.status).toBe('EXPIRADO');
  });

  it('caso válido: devolve o convite com o token, vale 7 dias e grava CONVITE_CRIADO na transação', async () => {
    const convite = await service.criar(CAMILA, 'Nova@Norte.example', AGORA);
    expect(convite).toMatchObject({
      email: 'nova@norte.example',
      status: 'PENDENTE',
      expiraEm: '2026-12-22T15:00:00.000Z',
    });
    expect(convite.token.length).toBeGreaterThanOrEqual(32);
    expect(banco.registro).toEqual([
      'transacao:inicio',
      'tx:convite.criar',
      'tx:auditoria:CONVITE_CRIADO',
      'transacao:fim',
    ]);
    expect(banco.auditoria.at(-1)).toEqual({
      espacoId: ESPACO_IDS.camila,
      usuarioId: USUARIO_IDS.camila,
      acao: 'CONVITE_CRIADO',
      detalhe: 'nova@norte.example',
    });
  });
});

describe('POST /convites/{token}/aceitar (R3)', () => {
  it('responde 404 NAO_ENCONTRADO para token inexistente', async () => {
    await expect(service.aceitar('nao-existe', null, {}, AGORA)).rejects.toMatchObject({
      codigo: 'NAO_ENCONTRADO',
    });
  });

  it('responde 409 CONFLITO para convite EXPIRADO e para ACEITO', async () => {
    for (const status of ['EXPIRADO', 'ACEITO'] as const) {
      const convite = banco.adicionarConvite(ESPACO_IDS.camila, 'nova@norte.example', status);
      await expect(
        service.aceitar(convite.token, null, { nome: 'Nova Pessoa', senha: '12345678' }, AGORA),
      ).rejects.toMatchObject({ codigo: 'CONFLITO' });
    }
  });

  it('grava como EXPIRADO o PENDENTE vencido na tentativa de aceite e responde 409', async () => {
    const convite = banco.adicionarConvite(
      ESPACO_IDS.camila,
      'nova@norte.example',
      'PENDENTE',
      '2026-12-15T14:59:59.000Z',
    );
    await expect(
      service.aceitar(convite.token, null, { nome: 'Nova Pessoa', senha: '12345678' }, AGORA),
    ).rejects.toMatchObject({ codigo: 'CONFLITO' });
    expect(banco.convites.find((c) => c.id === convite.id)?.status).toBe('EXPIRADO');
  });

  describe('quem não tem conta envia { nome, senha }', () => {
    it('cria o usuário com o e-mail do convite como SEGUNDO_TITULAR e devolve token do espaço', async () => {
      const convite = banco.adicionarConvite(ESPACO_IDS.camila, 'nova@norte.example');
      const { token } = await service.aceitar(
        convite.token,
        null,
        { nome: '  Nova Pessoa ', senha: '12345678' },
        AGORA,
      );
      const criado = banco.usuarios.find((u) => u.email === 'nova@norte.example');
      expect(criado).toMatchObject({ nome: 'Nova Pessoa', senhaHash: 'hash:12345678' });
      expect(banco.membroDe(criado?.id ?? '')).toEqual({
        espacoId: ESPACO_IDS.camila,
        usuarioId: criado?.id,
        papel: 'SEGUNDO_TITULAR',
      });
      expect(lerToken(token)).toEqual({
        sub: criado?.id,
        espacoId: ESPACO_IDS.camila,
        papelEspaco: 'SEGUNDO_TITULAR',
        papelSistema: 'USUARIO',
      });
    });

    it('marca ACEITO e grava CONVITE_ACEITO na mesma transação', async () => {
      const convite = banco.adicionarConvite(ESPACO_IDS.camila, 'nova@norte.example');
      await service.aceitar(convite.token, null, { nome: 'Nova', senha: '12345678' }, AGORA);
      expect(banco.registro).toEqual([
        'transacao:inicio',
        'tx:usuario.criar',
        'tx:membro.adicionar:SEGUNDO_TITULAR',
        'tx:convite.marcarAceito',
        'tx:auditoria:CONVITE_ACEITO',
        'transacao:fim',
      ]);
      expect(banco.convites.find((c) => c.id === convite.id)?.status).toBe('ACEITO');
      expect(banco.auditoria.at(-1)).toMatchObject({
        espacoId: ESPACO_IDS.camila,
        acao: 'CONVITE_ACEITO',
        detalhe: 'nova@norte.example',
      });
    });

    it('responde 400 ENTRADA_INVALIDA sem nome e senha', async () => {
      const convite = banco.adicionarConvite(ESPACO_IDS.camila, 'nova@norte.example');
      await expect(service.aceitar(convite.token, null, {}, AGORA)).rejects.toMatchObject({
        codigo: 'ENTRADA_INVALIDA',
        detalhes: [
          { campo: 'nome', mensagem: 'Informe o nome.' },
          { campo: 'senha', mensagem: 'Informe a senha.' },
        ],
      });
    });

    it('responde 409 CONFLITO sem token de acesso quando o e-mail do convite já tem conta', async () => {
      const convite = banco.adicionarConvite(ESPACO_IDS.camila, 'beatriz@norte.example');
      await expect(
        service.aceitar(convite.token, null, { nome: 'Beatriz', senha: '12345678' }, AGORA),
      ).rejects.toMatchObject({ codigo: 'CONFLITO' });
    });
  });

  describe('quem já tem conta envia corpo vazio e o próprio token', () => {
    it('único membro e sem conexão ATIVA: o espaço antigo sai com os dados e a auditoria, e ele entra', async () => {
      banco.adicionarDadosDoEspaco(ESPACO_BEATRIZ);
      banco.adicionarConexao(ESPACO_BEATRIZ, BEATRIZ, { id: 'expirada', status: 'EXPIRADA' });
      const convite = banco.adicionarConvite(ESPACO_IDS.camila, 'beatriz@norte.example');
      const { token } = await service.aceitar(convite.token, BEATRIZ_LOGADA, {}, AGORA);

      expect(banco.registro).toEqual([
        'transacao:inicio',
        'tx:conexao.excluirPorInteiro:expirada',
        'tx:alerta.apagarDoEspaco',
        'tx:envelope.apagarDoEspaco',
        'tx:convite.apagarDoEspaco',
        'tx:auditoria.apagarDoEspaco',
        'tx:espaco.apagar',
        'tx:membro.adicionar:SEGUNDO_TITULAR',
        'tx:convite.marcarAceito',
        'tx:auditoria:CONVITE_ACEITO',
        'transacao:fim',
      ]);
      expect(banco.espacos.some((e) => e.id === ESPACO_BEATRIZ)).toBe(false);
      expect(banco.alertas.filter((a) => a.espacoId === ESPACO_BEATRIZ)).toEqual([]);
      expect(banco.envelopes.filter((e) => e.espacoId === ESPACO_BEATRIZ)).toEqual([]);
      expect(banco.auditoria.filter((r) => r.espacoId === ESPACO_BEATRIZ)).toEqual([]);
      expect(banco.membroDe(BEATRIZ)).toEqual({
        espacoId: ESPACO_IDS.camila,
        usuarioId: BEATRIZ,
        papel: 'SEGUNDO_TITULAR',
      });
      expect(banco.convites.find((c) => c.id === convite.id)?.status).toBe('ACEITO');
      expect(lerToken(token)).toMatchObject({ sub: BEATRIZ, espacoId: ESPACO_IDS.camila });
    });

    it('responde 409 CONFLITO quando ele não é o único membro do seu espaço', async () => {
      const convite = banco.adicionarConvite(ESPACO_IDS.camila, 'leticia@norte.example');
      await expect(
        service.aceitar(convite.token, comoUsuario(LETICIA), {}, AGORA),
      ).rejects.toMatchObject({ codigo: 'CONFLITO' });
      expect(banco.membroDe(USUARIO_IDS.leticia)?.espacoId).toBe(ESPACO_IDS.rodrigo);
    });

    it('responde 409 CONFLITO quando ele tem conexão ATIVA', async () => {
      banco.adicionarConexao(ESPACO_BEATRIZ, BEATRIZ, { id: 'ativa' });
      const convite = banco.adicionarConvite(ESPACO_IDS.camila, 'beatriz@norte.example');
      await expect(service.aceitar(convite.token, BEATRIZ_LOGADA, {}, AGORA)).rejects.toMatchObject(
        { codigo: 'CONFLITO' },
      );
      expect(banco.espacos.some((e) => e.id === ESPACO_BEATRIZ)).toBe(true);
    });

    it('responde 403 SEM_PERMISSAO quando o e-mail dele é diferente do convite', async () => {
      const convite = banco.adicionarConvite(ESPACO_IDS.camila, 'outra@norte.example');
      await expect(service.aceitar(convite.token, BEATRIZ_LOGADA, {}, AGORA)).rejects.toMatchObject(
        { codigo: 'SEM_PERMISSAO' },
      );
    });

    it('responde 409 CONFLITO quando ele já é membro do espaço do convite', async () => {
      const convite = banco.adicionarConvite(ESPACO_IDS.camila, 'camila@norte.example');
      await expect(
        service.aceitar(convite.token, comoUsuario(CAMILA), {}, AGORA),
      ).rejects.toMatchObject({ codigo: 'CONFLITO' });
      expect(banco.espacos.some((e) => e.id === ESPACO_IDS.camila)).toBe(true);
    });

    it('o administrador responde 403 SEM_PERMISSAO', async () => {
      const convite = banco.adicionarConvite(ESPACO_IDS.camila, 'admin@norte.example');
      const admin: UsuarioContexto = {
        usuarioId: USUARIO_IDS.admin,
        papelSistema: 'ADMIN',
        espacoId: null,
        papelEspaco: null,
      };
      await expect(service.aceitar(convite.token, admin, {}, AGORA)).rejects.toMatchObject({
        codigo: 'SEM_PERMISSAO',
      });
    });
  });
});
