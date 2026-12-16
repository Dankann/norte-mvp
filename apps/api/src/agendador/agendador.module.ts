import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AlertasModule } from '../alertas/alertas.module.js';
import { ConexoesModule } from '../conexoes/conexoes.module.js';
import { EspacoModule } from '../espaco/espaco.module.js';
import { AgendadorService } from './agendador.service.js';

@Module({
  imports: [ScheduleModule.forRoot(), AlertasModule, ConexoesModule, EspacoModule],
  providers: [AgendadorService],
})
export class AgendadorModule {}
