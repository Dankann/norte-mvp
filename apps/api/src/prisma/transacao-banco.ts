import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from './prisma.service.js';

/** O cliente de uma transação aberta, ou o próprio Prisma fora dela. */
export type ClienteBanco = Prisma.TransactionClient;

const TEMPO_MAXIMO_MS = 30_000;

/**
 * Abre uma transação do Prisma para um service que precisa juntar escritas de vários repositories,
 * como as cascatas da ADR-13. Os repositories recebem o cliente da transação como último parâmetro.
 */
@Injectable()
export class TransacaoBanco {
  constructor(private readonly prisma: PrismaService) {}

  executar<T>(trabalho: (cliente: ClienteBanco) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(trabalho, { timeout: TEMPO_MAXIMO_MS });
  }
}
