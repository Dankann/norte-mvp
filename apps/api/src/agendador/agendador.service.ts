import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { FUSO_HORARIO, obterHoje } from '@norte/domain';
import { AlertaService } from '../alertas/alerta.service.js';
import { ConexaoService } from '../conexoes/conexao.service.js';
import { EspacoService } from '../espaco/espaco.service.js';

/** 0h, 6h, 12h e 18h (segundo, minuto, hora, dia, mês, dia da semana). */
export const HORARIOS_AGENDADOR = '0 0 0,6,12,18 * * *';

/**
 * ADR-08: em cada execução marca as conexões vencidas como `EXPIRADA`, sincroniza as `ATIVA` sem
 * auditoria e recalcula os alertas de cada espaço, só chamando os services. Um espaço que falha
 * não impede os outros.
 */
@Injectable()
export class AgendadorService {
  private readonly logger = new Logger(AgendadorService.name);

  constructor(
    private readonly espacos: EspacoService,
    private readonly conexoes: ConexaoService,
    private readonly alertas: AlertaService,
  ) {}

  // `unrefTimeout` deixa o processo encerrar sem esperar a próxima execução, e o Jest não chega
  // a iniciar o job: ele só sobe no bootstrap da aplicação, que os testes não fazem.
  @Cron(HORARIOS_AGENDADOR, {
    name: 'sincronizacao',
    timeZone: FUSO_HORARIO,
    waitForCompletion: true,
    unrefTimeout: true,
  })
  async executarAgendado(): Promise<void> {
    await this.executar();
  }

  async executar(agora: Date = new Date()): Promise<void> {
    for (const espacoId of await this.espacos.listarIds()) {
      try {
        await this.processarEspaco(espacoId, agora);
      } catch (erro) {
        this.logger.error(`Falha ao sincronizar o espaço ${espacoId}`, erro);
      }
    }
  }

  private async processarEspaco(espacoId: string, agora: Date): Promise<void> {
    await this.conexoes.marcarVencidas(espacoId, agora);
    const ativas = (await this.conexoes.listar(espacoId, agora)).filter(
      (conexao) => conexao.status === 'ATIVA',
    );
    for (const conexao of ativas) {
      await this.conexoes.sincronizarSemAuditoria(espacoId, conexao.id, agora);
    }
    await this.alertas.recalcular(espacoId, obterHoje(agora));
  }
}
