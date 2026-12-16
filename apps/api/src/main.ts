import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { FonteDadosService } from './fonte-dados/fonte-dados.service.js';

async function iniciar(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const fonte = app.get(FonteDadosService);
  const porta = Number(process.env['PORT'] ?? 3000);
  await app.listen(porta);
  console.log(`API no ar na porta ${porta}. Carga: ${fonte.descreverCarga()}`);
}

void iniciar();
