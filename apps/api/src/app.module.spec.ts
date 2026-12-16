import { Test } from '@nestjs/testing';
import { AlertaService } from './alertas/alerta.service.js';
import { AppModule } from './app.module.js';
import { AuthService } from './auth/auth.service.js';
import { PrismaService } from './prisma/prisma.service.js';

describe('AppModule', () => {
  it('monta o grafo de dependências sem abrir conexão com o banco', async () => {
    process.env['JWT_SECRET'] = 'segredo-de-teste';
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
    expect(modulo.get(AuthService)).toBeInstanceOf(AuthService);
    expect(modulo.get(AlertaService)).toBeInstanceOf(AlertaService);
  });
});
