import { Module } from '@nestjs/common';
import { AlertasModule } from '../alertas/alertas.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { ConexoesModule } from '../conexoes/conexoes.module.js';
import { EnvelopesModule } from '../envelopes/envelopes.module.js';
import { PrivacidadeModule } from '../privacidade/privacidade.module.js';
import { ConviteController } from './convite.controller.js';
import { ConviteRepository } from './convite.repository.js';
import { ConviteService } from './convite.service.js';
import { EspacoController } from './espaco.controller.js';
import { EspacoRepository } from './espaco.repository.js';
import { EspacoService } from './espaco.service.js';
import { ExclusaoContaController } from './exclusao-conta.controller.js';
import { ExclusaoContaService } from './exclusao-conta.service.js';

@Module({
  imports: [AlertasModule, AuthModule, ConexoesModule, EnvelopesModule, PrivacidadeModule],
  controllers: [EspacoController, ConviteController, ExclusaoContaController],
  providers: [
    EspacoRepository,
    ConviteRepository,
    EspacoService,
    ConviteService,
    ExclusaoContaService,
  ],
  exports: [EspacoService],
})
export class EspacoModule {}
