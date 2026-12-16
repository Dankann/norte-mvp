import { Module } from '@nestjs/common';
import { TransacaoRepository } from './transacao.repository.js';

@Module({
  providers: [TransacaoRepository],
  exports: [TransacaoRepository],
})
export class TransacoesModule {}
