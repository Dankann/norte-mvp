import { Module } from '@nestjs/common';
import { ComprometidoModule } from '../comprometido/comprometido.module.js';
import { ContasModule } from '../contas/contas.module.js';
import { EnvelopesModule } from '../envelopes/envelopes.module.js';
import { TransacoesModule } from '../transacoes/transacoes.module.js';
import { AlertaRepository } from './alerta.repository.js';
import { AlertaService } from './alerta.service.js';

@Module({
  imports: [ContasModule, TransacoesModule, ComprometidoModule, EnvelopesModule],
  providers: [AlertaRepository, AlertaService],
  exports: [AlertaService],
})
export class AlertasModule {}
