import type { CategoriaResposta, EnvelopeResposta } from '@norte/domain';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { salvarToken } from '../../api/sessao';
import {
  ME_CAMILA,
  SEM_ALERTAS,
  renderizarRotas,
  responderJson,
  simularApi,
} from '../../testes/apoio';

const CATEGORIAS: CategoriaResposta[] = [
  { id: 'c-alimentacao', nome: 'Alimentação' },
  { id: 'c-mercado', nome: 'Mercado' },
];

const ALIMENTACAO: EnvelopeResposta = {
  id: 'env-alimentacao',
  categoriaId: 'c-alimentacao',
  categoria: 'Alimentação',
  mes: '2026-12',
  limiteCentavos: 80000,
  consumoCentavos: 73600,
  percentual: 92,
};

function simularEnvelopes(extras: Record<string, () => Response> = {}) {
  salvarToken('token-da-camila');
  return simularApi({
    'GET /me': () => responderJson(200, ME_CAMILA),
    'GET /alertas': () => responderJson(200, SEM_ALERTAS),
    'GET /categorias': () => responderJson(200, CATEGORIAS),
    'GET /envelopes': () => responderJson(200, [ALIMENTACAO]),
    ...extras,
  });
}

function corpoDaChamada(fetch: ReturnType<typeof simularApi>, metodo: string): unknown {
  const chamada = fetch.mock.calls.find(([, init]) => init?.method === metodo);
  return JSON.parse(String(chamada?.[1]?.body));
}

describe('tela de envelopes', () => {
  it('envelope em 92% mostra o percentual escrito, a faixa em texto e a barra de atenção', async () => {
    simularEnvelopes();
    renderizarRotas('/envelopes');

    const item = within(
      (await screen.findByRole('heading', { name: 'Alimentação' })).closest('li') as HTMLElement,
    );
    expect(item.getByText('92%')).toBeTruthy();
    expect(item.getByText('Passou de 90%')).toBeTruthy();
    expect(item.getByText('R$ 736,00')).toBeTruthy();
    expect(item.getByText('R$ 800,00')).toBeTruthy();

    const barra = item.getByRole('progressbar', { name: 'Consumo do envelope de Alimentação' });
    expect(barra.getAttribute('aria-valuetext')).toBe('92% do limite usado');
    expect((barra.firstElementChild as HTMLElement).className).toContain('bg-atencao');
  });

  it('envelope acima do limite usa a faixa de saída e escreve o percentual real', async () => {
    simularEnvelopes({
      'GET /envelopes': () =>
        responderJson(200, [
          { ...ALIMENTACAO, consumoCentavos: 131460, limiteCentavos: 120000, percentual: 109 },
        ]),
    });
    renderizarRotas('/envelopes');

    expect(await screen.findByText('109%')).toBeTruthy();
    expect(screen.getByText('Limite atingido')).toBeTruthy();
    const barra = screen.getByRole('progressbar');
    expect(barra.getAttribute('aria-valuenow')).toBe('100');
    expect((barra.firstElementChild as HTMLElement).className).toContain('bg-saida');
  });

  it('mostra a mensagem da API quando os envelopes não carregam', async () => {
    simularEnvelopes({
      'GET /envelopes': () =>
        responderJson(400, {
          codigo: 'ENTRADA_INVALIDA',
          mensagem: 'Os dados enviados são inválidos.',
          detalhes: [{ campo: 'mes', mensagem: 'Use o formato AAAA-MM.' }],
        }),
    });
    renderizarRotas('/envelopes');

    expect(await screen.findByText('Não foi possível carregar.')).toBeTruthy();
    expect(screen.getByText('Os dados enviados são inválidos.')).toBeTruthy();
  });

  it('criar envelope envia o limite em centavos inteiros', async () => {
    const fetch = simularEnvelopes({
      'POST /envelopes': () =>
        responderJson(201, {
          ...ALIMENTACAO,
          id: 'env-mercado',
          categoriaId: 'c-mercado',
          categoria: 'Mercado',
          limiteCentavos: 120050,
          consumoCentavos: 0,
          percentual: 0,
        }),
    });
    renderizarRotas('/envelopes');
    await screen.findByRole('heading', { name: 'Alimentação' });

    const formulario = within(
      screen.getByRole('heading', { name: 'Novo envelope' }).closest('section') as HTMLElement,
    );
    fireEvent.change(formulario.getByLabelText('Categoria'), { target: { value: 'c-mercado' } });
    fireEvent.change(formulario.getByLabelText('Mês do envelope'), {
      target: { value: '2026-12' },
    });
    fireEvent.change(formulario.getByLabelText('Limite (R$)'), { target: { value: '1.200,50' } });
    fireEvent.click(formulario.getByRole('button', { name: 'Criar envelope' }));

    expect(await screen.findByText('Envelope criado.')).toBeTruthy();
    expect(corpoDaChamada(fetch, 'POST')).toEqual({
      categoriaId: 'c-mercado',
      mes: '2026-12',
      limiteCentavos: 120050,
    });
  });

  it('envelope duplicado mostra a mensagem do 409', async () => {
    simularEnvelopes({
      'POST /envelopes': () =>
        responderJson(409, {
          codigo: 'CONFLITO',
          mensagem: 'Já existe um envelope desta categoria neste mês.',
          detalhes: [],
        }),
    });
    renderizarRotas('/envelopes');
    await screen.findByRole('heading', { name: 'Alimentação' });

    fireEvent.change(screen.getByRole('combobox', { name: 'Categoria' }), {
      target: { value: 'c-alimentacao' },
    });
    fireEvent.change(screen.getByLabelText('Limite (R$)'), { target: { value: '500' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar envelope' }));

    expect(
      await screen.findByText('Já existe um envelope desta categoria neste mês.'),
    ).toBeTruthy();
  });

  it('não envia limite que não é um valor positivo', async () => {
    const fetch = simularEnvelopes();
    renderizarRotas('/envelopes');
    await screen.findByRole('heading', { name: 'Alimentação' });

    fireEvent.change(screen.getByRole('combobox', { name: 'Categoria' }), {
      target: { value: 'c-mercado' },
    });
    fireEvent.change(screen.getByLabelText('Limite (R$)'), { target: { value: '12,345' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar envelope' }));

    expect(screen.getByText('Informe um limite maior que zero, como 800,00.')).toBeTruthy();
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  it('alterar o limite envia PATCH com os centavos', async () => {
    const fetch = simularEnvelopes({
      'PATCH /envelopes/env-alimentacao': () =>
        responderJson(200, { ...ALIMENTACAO, limiteCentavos: 100000, percentual: 73 }),
    });
    renderizarRotas('/envelopes');

    fireEvent.click(await screen.findByRole('button', { name: 'Alterar limite de Alimentação' }));
    const campo = screen.getByLabelText('Novo limite de Alimentação (R$)') as HTMLInputElement;
    expect(campo.value).toBe('800,00');
    fireEvent.change(campo, { target: { value: '1000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar limite' }));

    await screen.findByRole('button', { name: 'Alterar limite de Alimentação' });
    expect(corpoDaChamada(fetch, 'PATCH')).toEqual({ limiteCentavos: 100000 });
  });

  it('excluir pede confirmação antes de enviar o DELETE', async () => {
    const fetch = simularEnvelopes({
      'DELETE /envelopes/env-alimentacao': () => responderJson(204),
    });
    renderizarRotas('/envelopes');

    fireEvent.click(await screen.findByRole('button', { name: 'Excluir envelope de Alimentação' }));
    expect(screen.getByText('Excluir o envelope de Alimentação?')).toBeTruthy();
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Excluir envelope' }));

    await vi.waitFor(() =>
      expect(fetch.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(true),
    );
  });
});
