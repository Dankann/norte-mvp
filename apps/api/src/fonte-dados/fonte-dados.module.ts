import { Module } from '@nestjs/common';
import { FonteDadosService } from './fonte-dados.service.js';

@Module({
  providers: [FonteDadosService],
  exports: [FonteDadosService],
})
export class FonteDadosModule {}
