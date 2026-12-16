import { Module } from '@nestjs/common';
import { RecorrenciaRepository } from '../comprometido/recorrencia.repository.js';
import { ContaRepository } from '../contas/conta.repository.js';
import { FaturaRepository } from '../contas/fatura.repository.js';
import { EnvelopeRepository } from '../envelopes/envelope.repository.js';
import { TransacaoRepository } from '../transacoes/transacao.repository.js';
import { AlertaController } from './alerta.controller.js';
import { AlertaRepository } from './alerta.repository.js';
import { AlertaService } from './alerta.service.js';

// Os módulos de transações, envelopes e conexões importam este para recalcular os alertas depois
// de cada escrita. Para não criar ciclo de módulos, os repositories que o recálculo lê são
// declarados aqui também; eles não guardam estado, só usam o PrismaService global.
@Module({
  controllers: [AlertaController],
  providers: [
    ContaRepository,
    FaturaRepository,
    TransacaoRepository,
    RecorrenciaRepository,
    EnvelopeRepository,
    AlertaRepository,
    AlertaService,
  ],
  exports: [AlertaService, AlertaRepository],
})
export class AlertasModule {}
