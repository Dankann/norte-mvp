import { Test } from '@nestjs/testing';
import { AppModule } from './app.module.js';
import { FonteDadosService } from './fonte-dados/fonte-dados.service.js';

describe('AppModule', () => {
  it('injeta a fonte de dados e le os pacotes compartilhados', async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const fonte = modulo.get(FonteDadosService);
    expect(fonte.descreverCarga()).toBe('4 instituições (America/Sao_Paulo)');
  });
});
