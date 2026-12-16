import { Module } from '@nestjs/common';
import { AlertasModule } from '../alertas/alertas.module.js';
import { CatalogoModule } from '../catalogo/catalogo.module.js';
import { ComprometidoModule } from '../comprometido/comprometido.module.js';
import { ContasModule } from '../contas/contas.module.js';
import { EspacoRepository } from '../espaco/espaco.repository.js';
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
    FonteDadosModule,
    PrivacidadeModule,
    TransacoesModule,
  ],
  controllers: [ConexaoController],
  // O `EspacoModule` importa este módulo; o repository do plano entra aqui direto, sem ciclo.
  providers: [ConexaoRepository, ConexaoService, EspacoRepository],
  exports: [ConexaoRepository, ConexaoService],
})
export class ConexoesModule {}
