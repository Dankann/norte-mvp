import type { ConviteResposta, EspacoResposta, MeResposta } from '@norte/domain';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { salvarToken } from '../../api/sessao';
import {
  ME_CAMILA,
  SEM_ALERTAS,
  renderizarRotas,
  responderJson,
  simularApi,
} from '../../testes/apoio';

const ME_RODRIGO: MeResposta = {
  usuario: {
    ...ME_CAMILA.usuario,
    id: 'u-rodrigo',
    nome: 'Rodrigo Pires',
    email: 'rodrigo@norte.example',
  },
  espaco: {
    id: 'e-rodrigo',
    nome: 'Espaço de Rodrigo',
    plano: 'NORTE_PLUS',
    papel: 'TITULAR',
    criadoEm: '2026-12-15T12:00:00.000Z',
  },
};

const ME_LETICIA: MeResposta = {
  usuario: {
    ...ME_CAMILA.usuario,
    id: 'u-leticia',
    nome: 'Letícia Pires',
    email: 'leticia@norte.example',
  },
  espaco: { ...ME_RODRIGO.espaco!, papel: 'SEGUNDO_TITULAR' },
};

const ESPACO_COMPARTILHADO: EspacoResposta = {
  id: 'e-rodrigo',
  nome: 'Espaço de Rodrigo',
  plano: 'NORTE_PLUS',
  criadoEm: '2026-12-15T12:00:00.000Z',
  membros: [
    {
      usuarioId: 'u-rodrigo',
      nome: 'Rodrigo Pires',
      email: 'rodrigo@norte.example',
      papel: 'TITULAR',
    },
    {
      usuarioId: 'u-leticia',
      nome: 'Letícia Pires',
      email: 'leticia@norte.example',
      papel: 'SEGUNDO_TITULAR',
    },
  ],
  convites: [
    {
      id: 'cv-1',
      email: 'leticia@norte.example',
      token: 'token-aceito',
      status: 'ACEITO',
      expiraEm: '2026-12-22T15:00:00.000Z',
    },
  ],
};

const ESPACO_CAMILA: EspacoResposta = {
  id: 'e-camila',
  nome: 'Espaço de Camila',
  plano: 'NORTE_PLUS',
  criadoEm: '2026-12-15T12:00:00.000Z',
  membros: [
    {
      usuarioId: 'u-camila',
      nome: 'Camila Duarte',
      email: 'camila@norte.example',
      papel: 'TITULAR',
    },
  ],
  convites: [],
};

const CONVITE_NOVO: ConviteResposta = {
  id: 'cv-2',
  email: 'bruno@norte.example',
  token: 'tok-123',
  status: 'PENDENTE',
  expiraEm: '2026-12-23T15:00:00.000Z',
};

function simularEspaco(me: MeResposta, espaco: () => EspacoResposta, extras = {}) {
  salvarToken('token');
  return simularApi({
    'GET /me': () => responderJson(200, me),
    'GET /alertas': () => responderJson(200, SEM_ALERTAS),
    'GET /espaco': () => responderJson(200, espaco()),
    ...extras,
  });
}

describe('tela do espaço', () => {
  it('mostra nome, plano, membros com papel e convites com status e validade', async () => {
    simularEspaco(ME_RODRIGO, () => ESPACO_COMPARTILHADO);
    renderizarRotas('/espaco');

    expect(await screen.findByRole('heading', { name: 'Espaço de Rodrigo' })).toBeTruthy();
    expect(screen.getByText('Plano Norte+')).toBeTruthy();
    expect(screen.getByText('Letícia Pires')).toBeTruthy();
    expect(screen.getByText('Segundo titular')).toBeTruthy();
    expect(screen.getByText('Aceito')).toBeTruthy();
    expect(screen.getByText('Validade 22/12/2026')).toBeTruthy();
    expect(screen.getByText('O espaço já tem dois membros, o máximo permitido.')).toBeTruthy();
  });

  it('mostra a mensagem da API quando o espaço não carrega', async () => {
    simularEspaco(ME_RODRIGO, () => ESPACO_COMPARTILHADO, {
      'GET /espaco': () =>
        responderJson(500, { codigo: 'ERRO_INTERNO', mensagem: 'Erro interno.', detalhes: [] }),
    });
    renderizarRotas('/espaco');

    expect(await screen.findByText('Não foi possível carregar.')).toBeTruthy();
    expect(screen.getByText('Erro interno.')).toBeTruthy();
  });

  it('segundo titular não vê as ações de convidar nem de remover', async () => {
    simularEspaco(ME_LETICIA, () => ESPACO_COMPARTILHADO);
    renderizarRotas('/espaco');

    await screen.findByRole('heading', { name: 'Espaço de Rodrigo' });
    expect(screen.queryByRole('heading', { name: 'Convidar segundo titular' })).toBeNull();
    expect(screen.queryByLabelText('E-mail do segundo titular')).toBeNull();
    expect(screen.queryByRole('button', { name: /Remover/ })).toBeNull();
  });

  it('o link do convite aparece depois de criar, apontando para a rota de aceite', async () => {
    let espaco = ESPACO_CAMILA;
    const fetch = simularEspaco(ME_CAMILA, () => espaco, {
      'POST /espaco/convites': () => {
        espaco = { ...ESPACO_CAMILA, convites: [CONVITE_NOVO] };
        return responderJson(201, CONVITE_NOVO);
      },
    });
    renderizarRotas('/espaco');

    fireEvent.change(await screen.findByLabelText('E-mail do segundo titular'), {
      target: { value: 'bruno@norte.example' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Convidar' }));

    const link = (await screen.findByLabelText(
      'Link do convite para bruno@norte.example',
    )) as HTMLInputElement;
    expect(link.value).toBe(new URL('/convite/tok-123', window.location.href).toString());
    expect(screen.getByText('Pendente')).toBeTruthy();
    const envio = fetch.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(JSON.parse(String(envio?.[1]?.body))).toEqual({ email: 'bruno@norte.example' });
  });

  it('espaço Free mostra a indicação do Norte+ no lugar do convite', async () => {
    simularEspaco({ ...ME_CAMILA, espaco: { ...ME_CAMILA.espaco!, plano: 'FREE' } }, () => ({
      ...ESPACO_CAMILA,
      plano: 'FREE',
    }));
    renderizarRotas('/espaco');

    expect(await screen.findByText('Recurso do Norte+')).toBeTruthy();
    expect(screen.queryByLabelText('E-mail do segundo titular')).toBeNull();
  });

  it('LIMITE_PLANO da API mostra a mensagem do Norte+', async () => {
    simularEspaco(ME_CAMILA, () => ESPACO_CAMILA, {
      'POST /espaco/convites': () =>
        responderJson(403, {
          codigo: 'LIMITE_PLANO',
          mensagem: 'Convidar um segundo titular é um recurso do Norte+.',
          detalhes: [],
        }),
    });
    renderizarRotas('/espaco');

    fireEvent.change(await screen.findByLabelText('E-mail do segundo titular'), {
      target: { value: 'bruno@norte.example' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Convidar' }));

    expect(
      await screen.findByText('Convidar um segundo titular é um recurso do Norte+.'),
    ).toBeTruthy();
    expect(screen.getByText('Recurso do Norte+')).toBeTruthy();
  });

  it('remover o segundo titular explica o efeito e só envia depois de confirmar', async () => {
    const fetch = simularEspaco(ME_RODRIGO, () => ESPACO_COMPARTILHADO, {
      'DELETE /espaco/membros/u-leticia': () => responderJson(204),
    });
    renderizarRotas('/espaco');

    fireEvent.click(await screen.findByRole('button', { name: 'Remover Letícia Pires do espaço' }));
    expect(screen.getByText(/As conexões que Letícia consentiu são revogadas/)).toBeTruthy();
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Remover do espaço' }));
    await vi.waitFor(() =>
      expect(fetch.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(true),
    );
  });
});
