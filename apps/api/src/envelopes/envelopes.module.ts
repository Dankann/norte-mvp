import { Module } from '@nestjs/common';
import { AlertasModule } from '../alertas/alertas.module.js';
import { CatalogoModule } from '../catalogo/catalogo.module.js';
import { TransacoesModule } from '../transacoes/transacoes.module.js';
import { EnvelopeController } from './envelope.controller.js';
import { EnvelopeRepository } from './envelope.repository.js';
import { EnvelopeService } from './envelope.service.js';

@Module({
  imports: [AlertasModule, CatalogoModule, TransacoesModule],
  controllers: [EnvelopeController],
  providers: [EnvelopeRepository, EnvelopeService],
  exports: [EnvelopeRepository],
})
export class EnvelopesModule {}
