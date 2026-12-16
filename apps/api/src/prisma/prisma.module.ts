import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';
import { TransacaoBanco } from './transacao-banco.js';

@Global()
@Module({
  providers: [PrismaService, TransacaoBanco],
  exports: [PrismaService, TransacaoBanco],
})
export class PrismaModule {}
