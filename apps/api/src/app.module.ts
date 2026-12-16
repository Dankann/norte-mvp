import { Module } from '@nestjs/common';
import { AlertasModule } from './alertas/alertas.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CatalogoModule } from './catalogo/catalogo.module.js';
import { ComprometidoModule } from './comprometido/comprometido.module.js';
import { ConexoesModule } from './conexoes/conexoes.module.js';
import { ContasModule } from './contas/contas.module.js';
import { EnvelopesModule } from './envelopes/envelopes.module.js';
import { FonteDadosModule } from './fonte-dados/fonte-dados.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ResumoModule } from './resumo/resumo.module.js';
import { TransacoesModule } from './transacoes/transacoes.module.js';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    FonteDadosModule,
    CatalogoModule,
    ConexoesModule,
    ContasModule,
    ResumoModule,
    ComprometidoModule,
    AlertasModule,
    TransacoesModule,
    EnvelopesModule,
  ],
})
export class AppModule {}
