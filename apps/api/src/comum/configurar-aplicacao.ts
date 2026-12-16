import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ExcecaoFilter } from './excecao.filter.js';
import { criarValidationPipe } from './validacao.pipe.js';

export const PREFIXO_API = 'api/v1';
export const CAMINHO_SWAGGER = 'api/docs';

export interface OpcoesAplicacao {
  corsOrigem: string;
  swagger: boolean;
}

/** Prefixo, CORS, validação, filtro de erro e Swagger. Usado pelo `main.ts` e pelos testes HTTP. */
export function configurarAplicacao(app: INestApplication, opcoes: OpcoesAplicacao): void {
  app.setGlobalPrefix(PREFIXO_API);
  app.enableCors({ origin: opcoes.corsOrigem });
  app.useGlobalPipes(criarValidationPipe());
  app.useGlobalFilters(new ExcecaoFilter());
  app.enableShutdownHooks();
  if (opcoes.swagger) {
    const documento = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Norte API')
        .setDescription('API do MVP do Norte. Valores em centavos inteiros.')
        .setVersion('1')
        .addBearerAuth()
        .build(),
    );
    SwaggerModule.setup(CAMINHO_SWAGGER, app, documento);
  }
}
