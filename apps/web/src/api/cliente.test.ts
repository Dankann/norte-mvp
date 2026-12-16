import { describe, expect, it } from 'vitest';
import { responderJson, simularApi } from '../testes/apoio';
import { ErroApi, requisitar, URL_API } from './cliente';
import { obterToken, salvarToken } from './sessao';

describe('cliente HTTP', () => {
  it('envia o token guardado no cabeçalho Authorization', async () => {
    salvarToken('token-da-camila');
    const fetch = simularApi({ 'GET /me': () => responderJson(200, { ok: true }) });

    await requisitar('/me');

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(String(url)).toBe(`${URL_API}/me`);
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer token-da-camila');
  });

  it('não envia Authorization sem sessão', async () => {
    const fetch = simularApi({ 'POST /auth/login': () => responderJson(200, { token: 'x' }) });

    await requisitar('/auth/login', {
      metodo: 'POST',
      corpo: { email: 'a@b.c', senha: '12345678' },
    });

    const init = fetch.mock.calls[0]?.[1];
    expect(new Headers(init?.headers).has('Authorization')).toBe(false);
    expect(init?.body).toBe(JSON.stringify({ email: 'a@b.c', senha: '12345678' }));
  });

  it('monta a consulta sem os parâmetros vazios', async () => {
    const fetch = simularApi({ 'GET /transacoes': () => responderJson(200, { itens: [] }) });

    await requisitar('/transacoes', {
      consulta: { q: 'mercado', conta: undefined, pagina: 2, de: '' },
    });

    expect(String(fetch.mock.calls[0]?.[0])).toBe(`${URL_API}/transacoes?q=mercado&pagina=2`);
  });

  it('trata 204 sem corpo e devolve undefined', async () => {
    salvarToken('token');
    simularApi({ 'DELETE /conexoes/c1': () => responderJson(204) });

    await expect(requisitar('/conexoes/c1', { metodo: 'DELETE' })).resolves.toBeUndefined();
  });

  it('converte o corpo de erro em ErroApi com codigo, mensagem e detalhes', async () => {
    salvarToken('token');
    const corpo = {
      codigo: 'LIMITE_PLANO',
      mensagem: 'O plano Free permite até 2 conexões ativas. Assine o Norte+ para conectar mais.',
      detalhes: [],
    };
    simularApi({ 'POST /conexoes': () => responderJson(403, corpo) });

    const erro = await requisitar('/conexoes', { metodo: 'POST', corpo: {} }).catch((e) => e);

    expect(erro).toBeInstanceOf(ErroApi);
    expect(erro).toMatchObject({ status: 403, codigo: 'LIMITE_PLANO', detalhes: [] });
    expect((erro as ErroApi).message).toBe(corpo.mensagem);
    expect(obterToken()).toBe('token');
  });

  it('usa a mensagem padrão do código quando o erro vem sem o corpo do contrato', async () => {
    simularApi({ 'GET /resumo': () => new Response('Bad Gateway', { status: 502 }) });

    const erro = await requisitar('/resumo').catch((e) => e);

    expect(erro).toMatchObject({ status: 502, codigo: 'ERRO_INTERNO' });
  });

  it('ao receber 401 apaga o token da sessão', async () => {
    salvarToken('token-vencido');
    simularApi({
      'GET /resumo': () =>
        responderJson(401, {
          codigo: 'NAO_AUTENTICADO',
          mensagem: 'Sessão expirada.',
          detalhes: [],
        }),
    });

    await expect(requisitar('/resumo')).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' });
    expect(obterToken()).toBeNull();
  });
});
