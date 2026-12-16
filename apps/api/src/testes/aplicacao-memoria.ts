// Sobe a API de verdade (AppModule, guards, pipes, filtro, services e JWT) sobre HTTP, com os
// repositories do Prisma trocados pelo banco em memória. Fica fora do build (tsconfig.build.json).
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { obterHoje } from '@norte/domain';
import { montarEstadoDeDemonstracao } from '@norte/fixtures';
import type { AddressInfo } from 'node:net';
import { AgendadorService } from '../agendador/agendador.service.js';
import { AlertaService } from '../alertas/alerta.service.js';
import { AppModule } from '../app.module.js';
import { configurarAplicacao } from '../comum/configurar-aplicacao.js';
import { BancoMemoria } from './banco-memoria.js';

export interface OpcoesAplicacaoEmMemoria {
  agora: Date;
  gerarId: () => string;
  gerarIdRegistro: () => string;
}

export interface AplicacaoEmMemoria {
  app: INestApplication;
  base: string;
  banco: BancoMemoria;
  fechar: () => Promise<void>;
}

const CORS_ORIGEM = 'http://localhost:5173';

export async function criarAplicacaoEmMemoria(
  opcoes: OpcoesAplicacaoEmMemoria,
): Promise<AplicacaoEmMemoria> {
  if (!process.env['JWT_SECRET']) {
    process.env['JWT_SECRET'] = 'segredo-de-teste-em-memoria';
  }
  const estado = montarEstadoDeDemonstracao({ agora: opcoes.agora, gerarId: opcoes.gerarId });
  const banco = new BancoMemoria(estado, {
    gerarIdRegistro: opcoes.gerarIdRegistro,
    instante: opcoes.agora.toISOString(),
  });

  let construtor = Test.createTestingModule({ imports: [AppModule] });
  for (const { provide, useValue } of banco.provedores()) {
    construtor = construtor.overrideProvider(provide).useValue(useValue);
  }
  // Sem o service, o ScheduleModule não encontra o `@Cron` e nenhum job é registrado.
  const modulo = await construtor.overrideProvider(AgendadorService).useValue({}).compile();

  const app = modulo.createNestApplication({ logger: false });
  configurarAplicacao(app, { corsOrigem: CORS_ORIGEM, swagger: false });
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;

  const alertas = app.get(AlertaService);
  const hoje = obterHoje(opcoes.agora);
  for (const espaco of estado.espacos) {
    await alertas.recalcular(espaco.id, hoje);
  }

  return {
    app,
    base: `http://127.0.0.1:${port}/api/v1`,
    banco,
    fechar: () => app.close(),
  };
}
