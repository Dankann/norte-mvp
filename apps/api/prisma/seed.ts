// Roda com `npm run db:seed` (tsx). O tsx não emite os metadados de decorators que a injeção do
// Nest usa, por isso as dependências são montadas à mão, com as mesmas classes da API.
import { existsSync } from 'node:fs';
import { AlertaRepository } from '../src/alertas/alerta.repository.js';
import { AlertaService } from '../src/alertas/alerta.service.js';
import { SenhaService } from '../src/auth/senha.service.js';
import { CargaInicialRepository } from '../src/carga-inicial/carga-inicial.repository.js';
import { CargaInicialService } from '../src/carga-inicial/carga-inicial.service.js';
import { RecorrenciaRepository } from '../src/comprometido/recorrencia.repository.js';
import { ContaRepository } from '../src/contas/conta.repository.js';
import { FaturaRepository } from '../src/contas/fatura.repository.js';
import { EnvelopeRepository } from '../src/envelopes/envelope.repository.js';
import { FonteDadosService } from '../src/fonte-dados/fonte-dados.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { TransacaoRepository } from '../src/transacoes/transacao.repository.js';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const prisma = new PrismaService();
const alertas = new AlertaService(
  new ContaRepository(prisma),
  new FaturaRepository(prisma),
  new TransacaoRepository(prisma),
  new RecorrenciaRepository(prisma),
  new EnvelopeRepository(prisma),
  new AlertaRepository(prisma),
);
const cargaInicial = new CargaInicialService(
  new FonteDadosService(),
  new SenhaService(),
  new CargaInicialRepository(prisma),
  alertas,
);

try {
  const contagens = await cargaInicial.popular(new Date());
  console.log('Seed concluído. Linhas por espaço:');
  console.table(contagens);
} finally {
  await prisma.$disconnect();
}
