import { Module } from '@nestjs/common';
import { ContaController } from './conta.controller.js';
import { ContaRepository } from './conta.repository.js';
import { ContaService } from './conta.service.js';
import { FaturaRepository } from './fatura.repository.js';

@Module({
  controllers: [ContaController],
  providers: [ContaRepository, FaturaRepository, ContaService],
  exports: [ContaRepository, FaturaRepository],
})
export class ContasModule {}
