import { Module } from '@nestjs/common';
import { ConexaoRepository } from './conexao.repository.js';
import { ConexaoService } from './conexao.service.js';

@Module({
  providers: [ConexaoRepository, ConexaoService],
  exports: [ConexaoRepository, ConexaoService],
})
export class ConexoesModule {}
