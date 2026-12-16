import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { salvarToken } from './api/sessao';
import {
  ME_ADMIN,
  ME_CAMILA,
  RESUMO_CAMILA,
  SEM_ALERTAS,
  renderizarRotas,
  responderJson,
  simularApi,
} from './testes/apoio';

describe('guarda de rota', () => {
  it('sem token, rota autenticada vai para o login', async () => {
    const fetch = simularApi({});
    const { roteador } = renderizarRotas('/extrato');

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeTruthy();
    expect(roteador.state.location.pathname).toBe('/login');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('administrador não entra em rota financeira e vai para a administração', async () => {
    salvarToken('token-do-admin');
    simularApi({ 'GET /me': () => responderJson(200, ME_ADMIN) });
    const { roteador } = renderizarRotas('/extrato');

    expect(await screen.findByRole('heading', { name: 'Administração' })).toBeTruthy();
    expect(roteador.state.location.pathname).toBe('/admin');
    expect(screen.queryByRole('link', { name: 'Extrato' })).toBeNull();
  });

  it('usuário comum não entra na administração e vai para o painel', async () => {
    salvarToken('token-da-camila');
    simularApi({
      'GET /me': () => responderJson(200, ME_CAMILA),
      'GET /resumo': () => responderJson(200, RESUMO_CAMILA),
      'GET /alertas': () => responderJson(200, SEM_ALERTAS),
    });
    const { roteador } = renderizarRotas('/admin');

    expect(await screen.findByRole('heading', { name: 'Olá, Camila' })).toBeTruthy();
    expect(roteador.state.location.pathname).toBe('/');
  });

  it('token recusado pela API volta para o login', async () => {
    salvarToken('token-vencido');
    simularApi({
      'GET /me': () =>
        responderJson(401, {
          codigo: 'NAO_AUTENTICADO',
          mensagem: 'Sessão expirada.',
          detalhes: [],
        }),
    });
    const { roteador } = renderizarRotas('/');

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeTruthy();
    expect(roteador.state.location.pathname).toBe('/login');
  });
});
