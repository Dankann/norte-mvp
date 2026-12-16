import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { obterToken } from '../../api/sessao';
import {
  ME_CAMILA,
  RESUMO_CAMILA,
  SEM_ALERTAS,
  renderizarRotas,
  responderJson,
  simularApi,
} from '../../testes/apoio';

function preencher(email: string, senha: string) {
  fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: senha } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
}

describe('tela de login', () => {
  it('mostra o formulário com e-mail, senha e o link de cadastro', () => {
    renderizarRotas('/login');

    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeTruthy();
    expect(screen.getByLabelText('E-mail').getAttribute('type')).toBe('email');
    expect(screen.getByLabelText('Senha').getAttribute('type')).toBe('password');
    expect(screen.getByRole('link', { name: 'Criar conta' }).getAttribute('href')).toBe(
      '/cadastro',
    );
  });

  it('não envia o formulário vazio e aponta os campos que faltam', () => {
    const fetch = simularApi({});
    renderizarRotas('/login');

    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(screen.getByText('Informe o e-mail.')).toBeTruthy();
    expect(screen.getByText('Informe a senha.')).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('credencial recusada mostra a mensagem da API', async () => {
    simularApi({
      'POST /auth/login': () =>
        responderJson(401, {
          codigo: 'NAO_AUTENTICADO',
          mensagem: 'E-mail ou senha inválidos.',
          detalhes: [],
        }),
    });
    renderizarRotas('/login');

    preencher('camila@norte.example', 'senha-errada');

    expect(await screen.findByText('E-mail ou senha inválidos.')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Não foi possível entrar.');
    expect(obterToken()).toBeNull();
  });

  it('login aceito guarda o token e abre o painel', async () => {
    simularApi({
      'POST /auth/login': () => responderJson(200, { token: 'token-da-camila' }),
      'GET /me': () => responderJson(200, ME_CAMILA),
      'GET /resumo': () => responderJson(200, RESUMO_CAMILA),
      'GET /alertas': () => responderJson(200, SEM_ALERTAS),
    });
    const { roteador } = renderizarRotas('/login');

    preencher('camila@norte.example', 'senha-certa');

    expect(await screen.findByRole('heading', { name: 'Olá, Camila' })).toBeTruthy();
    expect(roteador.state.location.pathname).toBe('/');
    expect(obterToken()).toBe('token-da-camila');
  });
});
