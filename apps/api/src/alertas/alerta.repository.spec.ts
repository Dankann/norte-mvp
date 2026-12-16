import type { PrismaService } from '../prisma/prisma.service.js';
import { AlertaRepository } from './alerta.repository.js';

interface ArgumentosUpsert {
  where: unknown;
  update: Record<string, unknown>;
  create: Record<string, unknown>;
}

describe('AlertaRepository.gravarPorChave', () => {
  it('faz upsert por (espaco_id, chave), atualiza só a mensagem e cria sem mexer em lido', async () => {
    const upserts: ArgumentosUpsert[] = [];
    let transacoes = 0;
    const prisma = {
      alerta: {
        upsert: (argumentos: ArgumentosUpsert) => {
          upserts.push(argumentos);
          return Promise.resolve(argumentos);
        },
      },
      $transaction: async (lista: Promise<unknown>[]) => {
        transacoes += 1;
        return Promise.all(lista);
      },
    };
    const repository = new AlertaRepository(prisma as unknown as PrismaService);

    await repository.gravarPorChave('espaco-a', [
      { tipo: 'VENCIMENTO', chave: 'VENCIMENTO:f1', mensagem: 'vence em 2 dias' },
    ]);

    expect(transacoes).toBe(1);
    expect(upserts).toEqual([
      {
        where: { espacoId_chave: { espacoId: 'espaco-a', chave: 'VENCIMENTO:f1' } },
        update: { mensagem: 'vence em 2 dias' },
        create: {
          espacoId: 'espaco-a',
          tipo: 'VENCIMENTO',
          chave: 'VENCIMENTO:f1',
          mensagem: 'vence em 2 dias',
        },
      },
    ]);
  });
});
