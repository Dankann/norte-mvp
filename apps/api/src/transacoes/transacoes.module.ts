import { Module } from '@nestjs/common';
import { AlertasModule } from '../alertas/alertas.module.js';
import { CatalogoModule } from '../catalogo/catalogo.module.js';
import { TransacaoController } from './transacao.controller.js';
import { TransacaoRepository } from './transacao.repository.js';
import { TransacaoService } from './transacao.service.js';

@Module({
  imports: [AlertasModule, CatalogoModule],
  controllers: [TransacaoController],
  providers: [TransacaoRepository, TransacaoService],
  exports: [TransacaoRepository],
})
export class TransacoesModule {}
