import { Module } from '@nestjs/common';
import { ConexaoRepository } from '../conexoes/conexao.repository.js';
import { ContasModule } from '../contas/contas.module.js';
import { EnvelopesModule } from '../envelopes/envelopes.module.js';
import { TransacoesModule } from '../transacoes/transacoes.module.js';
import { AuditoriaRepository } from './auditoria.repository.js';
import { PrivacidadeController } from './privacidade.controller.js';
import { PrivacidadeService } from './privacidade.service.js';

// O `ConexoesModule` importa este módulo pela auditoria; o repository de conexões entra aqui
// direto, sem ciclo. Ele não guarda estado, só usa o PrismaService global.
@Module({
  imports: [ContasModule, EnvelopesModule, TransacoesModule],
  controllers: [PrivacidadeController],
  providers: [AuditoriaRepository, ConexaoRepository, PrivacidadeService],
  exports: [AuditoriaRepository],
})
export class PrivacidadeModule {}
