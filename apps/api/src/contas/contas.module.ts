import { Module } from '@nestjs/common';
import { ContaRepository } from './conta.repository.js';
import { FaturaRepository } from './fatura.repository.js';

@Module({
  providers: [ContaRepository, FaturaRepository],
  exports: [ContaRepository, FaturaRepository],
})
export class ContasModule {}
