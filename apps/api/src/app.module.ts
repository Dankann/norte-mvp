import { Module } from '@nestjs/common';
import { AlertasModule } from './alertas/alertas.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ComprometidoModule } from './comprometido/comprometido.module.js';
import { ConexoesModule } from './conexoes/conexoes.module.js';
import { ContasModule } from './contas/contas.module.js';
import { EnvelopesModule } from './envelopes/envelopes.module.js';
import { FonteDadosModule } from './fonte-dados/fonte-dados.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { TransacoesModule } from './transacoes/transacoes.module.js';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    FonteDadosModule,
    ConexoesModule,
    ContasModule,
    TransacoesModule,
    ComprometidoModule,
    EnvelopesModule,
    AlertasModule,
  ],
})
export class AppModule {}
