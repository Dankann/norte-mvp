import { Body, Controller, Get, Param, Post, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  CODIGOS_ERRO,
  MENSAGENS_ERRO,
  STATUS_POR_CODIGO_ERRO,
  type CodigoErro,
} from '@norte/domain';
import { IsEmail, IsInt, IsPositive } from 'class-validator';
import type { AddressInfo } from 'node:net';
import { configurarAplicacao } from './configurar-aplicacao.js';
import { DominioException } from './dominio.exception.js';

const ORIGEM_WEB = 'http://localhost:5173';

class EcoDto {
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  email: string;

  @IsInt({ message: 'O limite precisa ser inteiro.' })
  @IsPositive({ message: 'O limite precisa ser positivo.' })
  limiteCentavos: number;
}

@Controller('teste')
class TesteController {
  @Get('erro/:codigo')
  lancar(@Param('codigo') codigo: CodigoErro): never {
    throw new DominioException(codigo);
  }

  @Get('conflito-com-detalhe')
  lancarConflitoComDetalhe(): never {
    throw new DominioException('CONFLITO', 'Já existe.', [{ campo: 'x', mensagem: 'y' }]);
  }

  @Get('falha')
  falhar(): never {
    throw new Error('conexão recusada em postgresql://norte:segredo@db');
  }

  @Post('eco')
  ecoar(@Body() corpo: EcoDto): EcoDto {
    return corpo;
  }
}

describe('ExcecaoFilter e ValidationPipe', () => {
  let app: INestApplication;
  let base: string;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ controllers: [TesteController] }).compile();
    app = modulo.createNestApplication({ logger: false });
    configurarAplicacao(app, { corsOrigem: ORIGEM_WEB, swagger: false });
    await app.listen(0, '127.0.0.1');
    const { port } = app.getHttpServer().address() as AddressInfo;
    base = `http://127.0.0.1:${port}/api/v1`;
  });

  afterAll(async () => {
    await app.close();
  });

  async function pedir(caminho: string, init?: RequestInit) {
    const resposta = await fetch(`${base}${caminho}`, init);
    return { status: resposta.status, corpo: (await resposta.json()) as unknown, resposta };
  }

  function postarJson(caminho: string, corpo: string) {
    return pedir(caminho, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: corpo,
    });
  }

  it.each(CODIGOS_ERRO)('responde %s com o status do código e o corpo padrão', async (codigo) => {
    const { status, corpo } = await pedir(`/teste/erro/${codigo}`);
    expect(status).toBe(STATUS_POR_CODIGO_ERRO[codigo]);
    expect(corpo).toEqual({ codigo, mensagem: MENSAGENS_ERRO[codigo], detalhes: [] });
  });

  it('deixa detalhes vazio fora de ENTRADA_INVALIDA', async () => {
    const { status, corpo } = await pedir('/teste/conflito-com-detalhe');
    expect(status).toBe(409);
    expect(corpo).toEqual({ codigo: 'CONFLITO', mensagem: 'Já existe.', detalhes: [] });
  });

  it('responde 400 ENTRADA_INVALIDA com um detalhe por campo inválido', async () => {
    const { status, corpo } = await postarJson(
      '/teste/eco',
      JSON.stringify({ email: 'sem-arroba', limiteCentavos: 10.5 }),
    );
    expect(status).toBe(400);
    expect(corpo).toEqual({
      codigo: 'ENTRADA_INVALIDA',
      mensagem: MENSAGENS_ERRO.ENTRADA_INVALIDA,
      detalhes: [
        { campo: 'email', mensagem: 'Informe um e-mail válido.' },
        { campo: 'limiteCentavos', mensagem: 'O limite precisa ser inteiro.' },
      ],
    });
  });

  it('responde 400 ENTRADA_INVALIDA para campo desconhecido', async () => {
    const { status, corpo } = await postarJson(
      '/teste/eco',
      JSON.stringify({ email: 'a@b.example', limiteCentavos: 100, espacoId: 'outro' }),
    );
    expect(status).toBe(400);
    expect(corpo).toMatchObject({
      codigo: 'ENTRADA_INVALIDA',
      detalhes: [{ campo: 'espacoId', mensagem: 'Campo não permitido.' }],
    });
  });

  it('aceita o corpo válido', async () => {
    const { status, corpo } = await postarJson(
      '/teste/eco',
      JSON.stringify({ email: 'a@b.example', limiteCentavos: 100 }),
    );
    expect(status).toBe(201);
    expect(corpo).toEqual({ email: 'a@b.example', limiteCentavos: 100 });
  });

  it('responde 400 ENTRADA_INVALIDA para JSON malformado', async () => {
    const { status, corpo } = await postarJson('/teste/eco', '{"email":');
    expect(status).toBe(400);
    expect(corpo).toMatchObject({ codigo: 'ENTRADA_INVALIDA' });
  });

  it('responde 404 NAO_ENCONTRADO com o corpo padrão para rota inexistente', async () => {
    const { status, corpo } = await pedir('/rota-que-nao-existe');
    expect(status).toBe(404);
    expect(corpo).toEqual({
      codigo: 'NAO_ENCONTRADO',
      mensagem: MENSAGENS_ERRO.NAO_ENCONTRADO,
      detalhes: [],
    });
  });

  it('responde 500 ERRO_INTERNO genérico, sem o detalhe interno do erro', async () => {
    const { status, corpo } = await pedir('/teste/falha');
    expect(status).toBe(500);
    expect(corpo).toEqual({
      codigo: 'ERRO_INTERNO',
      mensagem: MENSAGENS_ERRO.ERRO_INTERNO,
      detalhes: [],
    });
    expect(JSON.stringify(corpo)).not.toContain('segredo');
  });

  it('libera CORS para a origem do frontend', async () => {
    const { resposta } = await pedir('/teste/erro/CONFLITO', { headers: { origin: ORIGEM_WEB } });
    expect(resposta.headers.get('access-control-allow-origin')).toBe(ORIGEM_WEB);
  });
});
