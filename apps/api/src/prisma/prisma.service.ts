import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { obterVariavelObrigatoria } from '../comum/ambiente.js';
import { PrismaClient } from '../generated/prisma/client.js';

/** Único ponto de acesso ao banco. Só os repositories o injetam. */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super({
      adapter: new PrismaPg({ connectionString: obterVariavelObrigatoria('DATABASE_URL') }),
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
