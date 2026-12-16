import { avaliarSessao } from '@norte/domain';
import { ESPACO_IDS, USUARIO_IDS } from '@norte/fixtures';
import type { MembroContexto } from '../comum/usuario-contexto.js';
import type { EspacoService } from './espaco.service.js';
import { AGORA, BancoEspaco } from './testes/banco-espaco.js';

const RODRIGO: MembroContexto = {
  usuarioId: USUARIO_IDS.rodrigo,
  espacoId: ESPACO_IDS.rodrigo,
  papelEspaco: 'TITULAR',
};
const LETICIA: MembroContexto = {
  usuarioId: USUARIO_IDS.leticia,
  espacoId: ESPACO_IDS.rodrigo,
  papelEspaco: 'SEGUNDO_TITULAR',
};

let banco: BancoEspaco;
let service: EspacoService;

beforeEach(() => {
  banco = new BancoEspaco();
  service = banco.criarEspacoService();
});

describe('GET /espaco', () => {
  it('traz os membros, o titular primeiro, e os convites do espaço', async () => {
    banco.adicionarConvite(ESPACO_IDS.rodrigo, 'convite@norte.example', 'ACEITO');
    banco.adicionarConvite(ESPACO_IDS.camila, 'de-outro@norte.example');
    const espaco = await service.obter(ESPACO_IDS.rodrigo, AGORA);
    expect(espaco).toMatchObject({ id: ESPACO_IDS.rodrigo, plano: 'NORTE_PLUS' });
    expect(espaco.membros.map((m) => [m.nome, m.papel])).toEqual([
      ['Rodrigo Pires', 'TITULAR'],
      ['Letícia Pires', 'SEGUNDO_TITULAR'],
    ]);
    expect(espaco.convites.map((c) => c.email)).toEqual(['convite@norte.example']);
  });

  it('grava como EXPIRADO o convite PENDENTE vencido na leitura (R3)', async () => {
    const vencido = banco.adicionarConvite(
      ESPACO_IDS.camila,
      'nova@norte.example',
      'PENDENTE',
      '2026-12-15T14:00:00.000Z',
    );
    const valido = banco.adicionarConvite(ESPACO_IDS.camila, 'outra@norte.example');
    const espaco = await service.obter(ESPACO_IDS.camila, AGORA);
    expect(espaco.convites.find((c) => c.id === vencido.id)?.status).toBe('EXPIRADO');
    expect(espaco.convites.find((c) => c.id === valido.id)?.status).toBe('PENDENTE');
    expect(banco.convites.find((c) => c.id === vencido.id)?.status).toBe('EXPIRADO');
  });
});

describe('DELETE /espaco/membros/{usuarioId}', () => {
  beforeEach(() => {
    banco.adicionarConexao(ESPACO_IDS.rodrigo, USUARIO_IDS.rodrigo, { id: 'timbira-rodrigo' });
    banco.adicionarConexao(ESPACO_IDS.rodrigo, USUARIO_IDS.leticia, { id: 'solario-leticia' });
    banco.adicionarConexao(ESPACO_IDS.rodrigo, USUARIO_IDS.leticia, {
      id: 'trocado-leticia',
      status: 'EXPIRADA',
    });
    banco.adicionarConexao(ESPACO_IDS.rodrigo, USUARIO_IDS.leticia, {
      id: 'antiga-leticia',
      status: 'REVOGADA',
    });
  });

  it('responde 403 SEM_PERMISSAO quando quem pede é o segundo titular', async () => {
    await expect(service.removerMembro(LETICIA, USUARIO_IDS.rodrigo)).rejects.toMatchObject({
      codigo: 'SEM_PERMISSAO',
    });
    expect(banco.registro).toEqual([]);
  });

  it('responde 404 NAO_ENCONTRADO quando o alvo não é membro do espaço', async () => {
    await expect(service.removerMembro(RODRIGO, USUARIO_IDS.marcos)).rejects.toMatchObject({
      codigo: 'NAO_ENCONTRADO',
    });
  });

  it('responde 409 CONFLITO quando o titular tenta remover a si mesmo', async () => {
    await expect(service.removerMembro(RODRIGO, USUARIO_IDS.rodrigo)).rejects.toMatchObject({
      codigo: 'CONFLITO',
    });
  });

  it('revoga as conexões do membro, tira o membro, cria o espaço dele e grava MEMBRO_REMOVIDO, nessa ordem', async () => {
    await service.removerMembro(RODRIGO, USUARIO_IDS.leticia);
    expect(banco.registro).toEqual([
      'transacao:inicio',
      'tx:conexao.revogar:solario-leticia',
      'tx:conexao.revogar:trocado-leticia',
      'tx:membro.remover',
      'tx:espaco.criar:Espaço de Letícia',
      'tx:auditoria:MEMBRO_REMOVIDO',
      'transacao:fim',
      `alertas.recalcular:${ESPACO_IDS.rodrigo}`,
    ]);
  });

  it('a conexão do titular continua ATIVA e as do membro ficam REVOGADA', async () => {
    await service.removerMembro(RODRIGO, USUARIO_IDS.leticia);
    const status = Object.fromEntries(banco.conexoes.map((c) => [c.id, c.status]));
    expect(status).toEqual({
      'timbira-rodrigo': 'ATIVA',
      'solario-leticia': 'REVOGADA',
      'trocado-leticia': 'REVOGADA',
      'antiga-leticia': 'REVOGADA',
    });
  });

  it('o membro removido vira TITULAR de um espaço Free novo e vazio', async () => {
    await service.removerMembro(RODRIGO, USUARIO_IDS.leticia);
    const membro = banco.membroDe(USUARIO_IDS.leticia);
    const espaco = banco.espacos.find((e) => e.id === membro?.espacoId);
    expect(membro?.papel).toBe('TITULAR');
    expect(espaco).toMatchObject({ nome: 'Espaço de Letícia', plano: 'FREE' });
    expect(banco.conexoes.filter((c) => c.espacoId === espaco?.id)).toEqual([]);
    expect(banco.membros.filter((m) => m.espacoId === ESPACO_IDS.rodrigo)).toEqual([
      { espacoId: ESPACO_IDS.rodrigo, usuarioId: USUARIO_IDS.rodrigo, papel: 'TITULAR' },
    ]);
  });

  it('grava MEMBRO_REMOVIDO no espaço de origem, com o titular como autor e sem valor financeiro', async () => {
    await service.removerMembro(RODRIGO, USUARIO_IDS.leticia);
    expect(banco.auditoria.filter((r) => r.acao !== 'CONEXAO_REVOGADA')).toEqual([
      {
        espacoId: ESPACO_IDS.rodrigo,
        usuarioId: USUARIO_IDS.rodrigo,
        acao: 'MEMBRO_REMOVIDO',
        detalhe: 'Letícia Pires',
      },
    ]);
    expect(banco.auditoria.filter((r) => r.acao === 'CONEXAO_REVOGADA')).toHaveLength(2);
  });

  it('o token antigo do removido deixa de valer: o guard responde 401 NAO_AUTENTICADO', async () => {
    await service.removerMembro(RODRIGO, USUARIO_IDS.leticia);
    const recusa = avaliarSessao({
      payload: {
        sub: USUARIO_IDS.leticia,
        espacoId: ESPACO_IDS.rodrigo,
        papelEspaco: 'SEGUNDO_TITULAR',
        papelSistema: 'USUARIO',
      },
      status: 'ATIVO',
      membroDoEspacoDoToken: banco.membroDe(USUARIO_IDS.leticia)?.espacoId === ESPACO_IDS.rodrigo,
    });
    expect(recusa?.codigo).toBe('NAO_AUTENTICADO');
  });
});
