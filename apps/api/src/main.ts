import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { lerAmbiente } from './comum/ambiente.js';
import { CAMINHO_SWAGGER, PREFIXO_API, configurarAplicacao } from './comum/configurar-aplicacao.js';

async function iniciar(): Promise<void> {
  const ambiente = lerAmbiente();
  const app = await NestFactory.create(AppModule);
  configurarAplicacao(app, { corsOrigem: ambiente.corsOrigem, swagger: !ambiente.producao });
  await app.listen(ambiente.porta);
  const logger = new Logger('Norte');
  logger.log(`API em http://localhost:${ambiente.porta}/${PREFIXO_API}`);
  if (!ambiente.producao) {
    logger.log(`Swagger em http://localhost:${ambiente.porta}/${CAMINHO_SWAGGER}`);
  }
}

void iniciar();
