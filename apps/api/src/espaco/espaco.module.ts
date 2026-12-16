import { Module } from '@nestjs/common';
import { EspacoRepository } from './espaco.repository.js';

@Module({
  providers: [EspacoRepository],
  exports: [EspacoRepository],
})
export class EspacoModule {}
