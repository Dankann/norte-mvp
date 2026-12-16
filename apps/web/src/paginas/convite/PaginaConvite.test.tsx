import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { obterToken, salvarToken } from '../../api/sessao';
import { ME_CAMILA, renderizarRotas, responderJson, simularApi } from '../../testes/apoio';

function erro(status: number, codigo: string, mensagem: string) {
  return () => responderJson(status, { codigo, mensagem, detalhes: [] });
}

function corpoDoAceite(fetch: ReturnType<typeof simularApi>): unknown {
  const chamada = fetch.mock.calls.find(([, init]) => init?.method === 'POST');
  return JSON.parse(String(chamada?.[1]?.body));
}

describe('tela pública de aceite de convite', () => {
  it('sem sessão mostra o cadastro com nome e senha e o link para entrar', () => {
    renderizarRotas('/convite/tok-123');

    expect(screen.getByRole('heading', { name: 'Convite para um espaço' })).toBeTruthy();
    expect(screen.getByLabelText('Nome')).toBeTruthy();
    expect(screen.getByLabelText('Senha').getAttribute('type')).toBe('password');
    expect(screen.getByRole('link', { name: 'Entre para aceitar' }).getAttribute('href')).toBe(
      '/login',
    );
  });

  it('não envia senha com menos de 8 caracteres', () => {
    const fetch = simularApi({});
    renderizarRotas('/convite/tok-123');

    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Bruno Lima' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'curta' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta e aceitar' }));

    expect(screen.getByText('A senha precisa ter ao menos 8 caracteres.')).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('aceite com nome e senha guarda o token novo e entra no espaço', async () => {
    const fetch = simularApi({
      'POST /convites/tok-123/aceitar': () => responderJson(200, { token: 'token-novo' }),
      'GET /me': () => responderJson(200, ME_CAMILA),
    });
    const { roteador } = renderizarRotas('/convite/tok-123');

    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: ' Bruno Lima ' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha-segura' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta e aceitar' }));

    await vi.waitFor(() => expect(roteador.state.location.pathname).toBe('/'));
    expect(obterToken()).toBe('token-novo');
    expect(corpoDoAceite(fetch)).toEqual({ nome: 'Bruno Lima', senha: 'senha-segura' });
  });

  it.each([
    [404, 'NAO_ENCONTRADO', 'Convite não encontrado.', 'Recurso não encontrado.'],
    [
      409,
      'CONFLITO',
      'Não foi possível aceitar este convite.',
      'Este convite já foi aceito ou expirou.',
    ],
  ])('resposta %i mostra a mensagem da API', async (status, codigo, titulo, mensagem) => {
    simularApi({ 'POST /convites/tok-123/aceitar': erro(status, codigo, mensagem) });
    renderizarRotas('/convite/tok-123');

    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Bruno Lima' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha-segura' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta e aceitar' }));

    expect(await screen.findByText(mensagem)).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain(titulo);
    expect(obterToken()).toBeNull();
  });

  it('com sessão aceita com corpo vazio', async () => {
    salvarToken('token-da-camila');
    const fetch = simularApi({
      'GET /me': () => responderJson(200, ME_CAMILA),
      'POST /convites/tok-123/aceitar': () => responderJson(200, { token: 'token-compartilhado' }),
    });
    const { roteador } = renderizarRotas('/convite/tok-123');

    expect(await screen.findByText('Camila Duarte')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Aceitar convite' }));

    await vi.waitFor(() => expect(roteador.state.location.pathname).toBe('/'));
    expect(obterToken()).toBe('token-compartilhado');
    expect(corpoDoAceite(fetch)).toEqual({});
  });

  it('com sessão de outro e-mail mostra o 403', async () => {
    salvarToken('token-da-camila');
    simularApi({
      'GET /me': () => responderJson(200, ME_CAMILA),
      'POST /convites/tok-123/aceitar': erro(
        403,
        'SEM_PERMISSAO',
        'O convite é para outro e-mail.',
      ),
    });
    renderizarRotas('/convite/tok-123');

    fireEvent.click(await screen.findByRole('button', { name: 'Aceitar convite' }));

    expect(await screen.findByText('O convite é para outro e-mail.')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Este convite não é para você.');
    expect(obterToken()).toBe('token-da-camila');
  });
});
