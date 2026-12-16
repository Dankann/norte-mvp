import { Module } from '@nestjs/common';
import { AlertasModule } from '../alertas/alertas.module.js';
import { CatalogoModule } from '../catalogo/catalogo.module.js';
import { ComprometidoModule } from '../comprometido/comprometido.module.js';
import { ContasModule } from '../contas/contas.module.js';
import { EspacoModule } from '../espaco/espaco.module.js';
import { FonteDadosModule } from '../fonte-dados/fonte-dados.module.js';
import { PrivacidadeModule } from '../privacidade/privacidade.module.js';
import { TransacoesModule } from '../transacoes/transacoes.module.js';
import { ConexaoController } from './conexao.controller.js';
import { ConexaoRepository } from './conexao.repository.js';
import { ConexaoService } from './conexao.service.js';

@Module({
  imports: [
    AlertasModule,
    CatalogoModule,
    ComprometidoModule,
    ContasModule,
    EspacoModule,
    FonteDadosModule,
    PrivacidadeModule,
    TransacoesModule,
  ],
  controllers: [ConexaoController],
  providers: [ConexaoRepository, ConexaoService],
  exports: [ConexaoRepository, ConexaoService],
})
export class ConexoesModule {}
