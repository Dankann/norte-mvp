import { Module } from '@nestjs/common';
import { RecorrenciaRepository } from './recorrencia.repository.js';

@Module({
  providers: [RecorrenciaRepository],
  exports: [RecorrenciaRepository],
})
export class ComprometidoModule {}
