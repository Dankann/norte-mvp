import { Module } from '@nestjs/common';
import { ComprometidoModule } from '../comprometido/comprometido.module.js';
import { ConexoesModule } from '../conexoes/conexoes.module.js';
import { ContasModule } from '../contas/contas.module.js';
import { TransacoesModule } from '../transacoes/transacoes.module.js';
import { ResumoController } from './resumo.controller.js';
import { ResumoService } from './resumo.service.js';

@Module({
  imports: [ComprometidoModule, ConexoesModule, ContasModule, TransacoesModule],
  controllers: [ResumoController],
  providers: [ResumoService],
})
export class ResumoModule {}
