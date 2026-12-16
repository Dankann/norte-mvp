import { Reflector } from '@nestjs/core';
import type { ConexaoResposta, StatusConexao } from '@norte/domain';
import type { AlertaService } from '../alertas/alerta.service.js';
import type { ConexaoService } from '../conexoes/conexao.service.js';
import type { EspacoService } from '../espaco/espaco.service.js';
import { AgendadorService } from './agendador.service.js';

const AGORA = new Date('2026-12-15T21:00:00.000Z');

function criarConexao(id: string, status: StatusConexao): ConexaoResposta {
  return { id, status } as ConexaoResposta;
}

describe('AgendadorService', () => {
  let eventos: string[];
  let conexoesPorEspaco: Map<string, ConexaoResposta[]>;
  let agendador: AgendadorService;

  beforeEach(() => {
    eventos = [];
    conexoesPorEspaco = new Map([
      [
        'espaco-a',
        [
          criarConexao('ativa-1', 'ATIVA'),
          criarConexao('vencida', 'ATIVA'),
          criarConexao('revogada', 'REVOGADA'),
        ],
      ],
      ['espaco-b', [criarConexao('ativa-2', 'ATIVA')]],
    ]);
    const espacos: Partial<EspacoService> = {
      listarIds: async () => ['espaco-a', 'espaco-b'],
    };
    const conexoes: Partial<ConexaoService> = {
      marcarVencidas: async (espacoId, agora) => {
        eventos.push(`marcarVencidas:${espacoId}:${agora?.toISOString()}`);
        for (const conexao of conexoesPorEspaco.get(espacoId) ?? []) {
          if (conexao.id === 'vencida') {
            conexao.status = 'EXPIRADA';
          }
        }
        return 1;
      },
      listar: async (espacoId) => conexoesPorEspaco.get(espacoId) ?? [],
      sincronizarSemAuditoria: async (espacoId, conexaoId) => {
        eventos.push(`sincronizarSemAuditoria:${espacoId}:${conexaoId}`);
      },
      sincronizar: async () => {
        throw new Error('o agendador não usa a sincronização manual, que grava auditoria');
      },
    };
    const alertas: Partial<AlertaService> = {
      recalcular: async (espacoId, hoje) => {
        eventos.push(`recalcular:${espacoId}:${hoje}`);
        return [];
      },
    };
    agendador = new AgendadorService(
      espacos as EspacoService,
      conexoes as ConexaoService,
      alertas as AlertaService,
    );
  });

  it('marca as vencidas, sincroniza só as ATIVA sem auditoria e recalcula os alertas de cada espaço', async () => {
    await agendador.executar(AGORA);
    expect(eventos).toEqual([
      'marcarVencidas:espaco-a:2026-12-15T21:00:00.000Z',
      'sincronizarSemAuditoria:espaco-a:ativa-1',
      'recalcular:espaco-a:2026-12-15',
      'marcarVencidas:espaco-b:2026-12-15T21:00:00.000Z',
      'sincronizarSemAuditoria:espaco-b:ativa-2',
      'recalcular:espaco-b:2026-12-15',
    ]);
  });

  it('usa hoje em America/Sao_Paulo no recálculo', async () => {
    await agendador.executar(new Date('2026-12-16T02:30:00.000Z'));
    expect(eventos).toContain('recalcular:espaco-a:2026-12-15');
  });

  it('a falha de um espaço não impede os outros', async () => {
    conexoesPorEspaco.set('espaco-a', [criarConexao('quebrada', 'ATIVA')]);
    const sincronizar = agendador['conexoes'].sincronizarSemAuditoria;
    agendador['conexoes'].sincronizarSemAuditoria = async (espacoId, conexaoId, agora) => {
      if (conexaoId === 'quebrada') {
        throw new Error('falha simulada');
      }
      return sincronizar(espacoId, conexaoId, agora);
    };
    agendador['logger'].error = () => undefined;
    await agendador.executar(AGORA);
    expect(eventos).toContain('recalcular:espaco-b:2026-12-15');
  });

  it('roda às 0h, 6h, 12h e 18h de America/Sao_Paulo, sem segurar o processo', () => {
    const opcoes = new Reflector().get<Record<string, unknown>>(
      'SCHEDULE_CRON_OPTIONS',
      AgendadorService.prototype.executarAgendado,
    );
    expect(opcoes).toMatchObject({
      cronTime: '0 0 0,6,12,18 * * *',
      timeZone: 'America/Sao_Paulo',
      unrefTimeout: true,
    });
  });
});
