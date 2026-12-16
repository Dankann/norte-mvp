import { Module } from '@nestjs/common';
import { FonteDadosService } from './fonte-dados/fonte-dados.service.js';

@Module({
  providers: [FonteDadosService],
})
export class AppModule {}
