import { Module } from '@nestjs/common';
import { ContasModule } from '../contas/contas.module.js';
import { TransacoesModule } from '../transacoes/transacoes.module.js';
import { ComprometidoController } from './comprometido.controller.js';
import { ComprometidoService } from './comprometido.service.js';
import { RecorrenciaRepository } from './recorrencia.repository.js';

@Module({
  imports: [ContasModule, TransacoesModule],
  controllers: [ComprometidoController],
  providers: [RecorrenciaRepository, ComprometidoService],
  exports: [RecorrenciaRepository],
})
export class ComprometidoModule {}
