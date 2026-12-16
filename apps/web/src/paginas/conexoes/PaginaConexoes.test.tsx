import {
  MENSAGEM_LIMITE_CONEXOES,
  type ConexaoResposta,
  type InstituicaoResposta,
} from '@norte/domain';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { salvarToken } from '../../api/sessao';
import {
  ME_CAMILA,
  SEM_ALERTAS,
  renderizarRotas,
  responderJson,
  simularApi,
} from '../../testes/apoio';

const CONEXAO_SOLARIO: ConexaoResposta = {
  id: 'x-solario',
  instituicaoId: 'i-solario',
  instituicao: 'Banco Solário',
  tipoInstituicao: 'BANCO',
  usuarioId: 'u-camila',
  usuario: 'Camila Duarte',
  escopos: ['CONTAS', 'CARTOES'],
  status: 'ATIVA',
  consentidoEm: '2026-12-01T13:00:00.000Z',
  expiraEm: '2027-12-01T13:00:00.000Z',
  ultimaSincEm: '2026-12-15T12:00:00.000Z',
};

const CONEXAO_TROCADO: ConexaoResposta = {
  ...CONEXAO_SOLARIO,
  id: 'x-trocado',
  instituicaoId: 'i-trocado',
  instituicao: 'Carteira Trocado',
  tipoInstituicao: 'CARTEIRA',
  escopos: ['CONTAS'],
  expiraEm: '2026-12-20T15:00:00.000Z',
};

const CONEXAO_DA_LETICIA: ConexaoResposta = {
  ...CONEXAO_SOLARIO,
  id: 'x-timbira',
  instituicaoId: 'i-timbira',
  instituicao: 'Banco Timbira',
  usuarioId: 'u-leticia',
  usuario: 'Letícia Pires',
};

const CONEXAO_EXPIRADA: ConexaoResposta = {
  ...CONEXAO_SOLARIO,
  id: 'x-cumeeira-antiga',
  instituicaoId: 'i-cumeeira',
  instituicao: 'Corretora Cumeeira',
  tipoInstituicao: 'CORRETORA',
  escopos: ['INVESTIMENTOS'],
  status: 'EXPIRADA',
  expiraEm: '2026-12-10T13:00:00.000Z',
};

const CATALOGO: InstituicaoResposta[] = [
  { id: 'i-solario', nome: 'Banco Solário', tipo: 'BANCO', ativa: true },
  { id: 'i-trocado', nome: 'Carteira Trocado', tipo: 'CARTEIRA', ativa: true },
  { id: 'i-cumeeira', nome: 'Corretora Cumeeira', tipo: 'CORRETORA', ativa: true },
];

const NOVA_CONEXAO: ConexaoResposta = {
  ...CONEXAO_SOLARIO,
  id: 'x-cumeeira',
  instituicaoId: 'i-cumeeira',
  instituicao: 'Corretora Cumeeira',
  tipoInstituicao: 'CORRETORA',
  escopos: ['INVESTIMENTOS'],
};

function abrir(conexoes: ConexaoResposta[], extras: Record<string, () => Response> = {}) {
  salvarToken('token');
  const fetch = simularApi({
    'GET /me': () => responderJson(200, ME_CAMILA),
    'GET /alertas': () => responderJson(200, SEM_ALERTAS),
    'GET /conexoes': () => responderJson(200, conexoes),
    ...extras,
  });
  renderizarRotas('/conexoes');
  return fetch;
}

function itemDa(instituicao: string): HTMLElement {
  return screen.getByRole('listitem', { name: instituicao });
}

async function abrirFormulario() {
  fireEvent.click(await screen.findByRole('button', { name: 'Conectar instituição' }));
  await screen.findByRole('radio', { name: /Corretora Cumeeira/ });
}

describe('tela de conexões', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-15T15:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('lista instituição, escopos, status, quem consentiu e as datas', async () => {
    abrir([CONEXAO_SOLARIO, CONEXAO_DA_LETICIA]);

    const solario = within(await screen.findByRole('listitem', { name: 'Banco Solário' }));
    expect(solario.getByText('Ativa')).toBeTruthy();
    expect(solario.getByText('Contas, Cartões')).toBeTruthy();
    expect(solario.getByText('Você (Camila Duarte)')).toBeTruthy();
    expect(solario.getByText('01/12/2026')).toBeTruthy();
    expect(solario.getByText('01/12/2027')).toBeTruthy();
    expect(solario.getByText('15/12/2026')).toBeTruthy();
    expect(within(itemDa('Banco Timbira')).getByText('Letícia Pires')).toBeTruthy();
  });

  it('avisa quando faltam 15 dias ou menos para expirar', async () => {
    abrir([CONEXAO_TROCADO, CONEXAO_SOLARIO]);

    const trocado = within(await screen.findByRole('listitem', { name: 'Carteira Trocado' }));
    expect(trocado.getByText(/O consentimento expira em 5 dias\./)).toBeTruthy();
    expect(within(itemDa('Banco Solário')).queryByText(/O consentimento expira/)).toBeNull();
  });

  it('conexão expirada avisa que os dados estão desatualizados e não sincroniza', async () => {
    abrir([CONEXAO_EXPIRADA]);

    const expirada = within(await screen.findByRole('listitem', { name: 'Corretora Cumeeira' }));
    expect(expirada.getByText('Expirada')).toBeTruthy();
    expect(expirada.getByText('Dados desatualizados')).toBeTruthy();
    expect(expirada.queryByRole('button', { name: 'Sincronizar' })).toBeNull();
    expect(expirada.getByRole('button', { name: 'Renovar' })).toBeTruthy();
  });

  it('renovar e revogar ficam indisponíveis para quem não consentiu', async () => {
    abrir([CONEXAO_DA_LETICIA]);

    const timbira = within(await screen.findByRole('listitem', { name: 'Banco Timbira' }));
    const revogar = timbira.getByRole('button', { name: 'Revogar' }) as HTMLButtonElement;
    const renovar = timbira.getByRole('button', { name: 'Renovar' }) as HTMLButtonElement;
    expect(revogar.disabled).toBe(true);
    expect(renovar.disabled).toBe(true);
    expect(revogar.getAttribute('aria-describedby')).toBeTruthy();
    expect(
      timbira.getByText(
        'Só Letícia Pires, que deu o consentimento, pode renovar ou revogar esta conexão.',
      ),
    ).toBeTruthy();
    expect(
      (timbira.getByRole('button', { name: 'Sincronizar' }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it('revogar pede confirmação, explica o efeito e só então chama a API', async () => {
    const fetch = abrir([CONEXAO_SOLARIO], {
      'DELETE /conexoes/x-solario': () => responderJson(204),
    });

    const solario = within(await screen.findByRole('listitem', { name: 'Banco Solário' }));
    fireEvent.click(solario.getByRole('button', { name: 'Revogar' }));

    expect(solario.getByText(/serão apagadas/)).toBeTruthy();
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false);

    fireEvent.click(solario.getByRole('button', { name: 'Confirmar revogação' }));

    expect(await solario.findByText(/Consentimento revogado\./)).toBeTruthy();
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(true);
  });

  it('conecta uma instituição e volta para a lista com a nova conexão', async () => {
    let conexoes = [CONEXAO_SOLARIO];
    const fetch = abrir([], {
      'GET /conexoes': () => responderJson(200, conexoes),
      'GET /instituicoes': () => responderJson(200, CATALOGO),
      'POST /conexoes': () => {
        conexoes = [NOVA_CONEXAO, CONEXAO_SOLARIO];
        return responderJson(201, NOVA_CONEXAO);
      },
    });
    await abrirFormulario();

    expect(
      (screen.getByRole('radio', { name: /Banco Solário/ }) as HTMLInputElement).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: /Corretora Cumeeira/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Investimentos/ }));
    fireEvent.change(screen.getByLabelText('Prazo do consentimento'), { target: { value: '6' } });
    fireEvent.click(screen.getByRole('button', { name: 'Conectar' }));

    expect(await screen.findByText('Corretora Cumeeira conectada.')).toBeTruthy();
    const post = fetch.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      instituicaoId: 'i-cumeeira',
      escopos: ['INVESTIMENTOS'],
      prazoMeses: 6,
    });
    expect(await screen.findByRole('listitem', { name: 'Corretora Cumeeira' })).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('exige ao menos um escopo antes de enviar', async () => {
    const fetch = abrir([CONEXAO_SOLARIO], {
      'GET /instituicoes': () => responderJson(200, CATALOGO),
    });
    await abrirFormulario();

    fireEvent.click(screen.getByRole('radio', { name: /Corretora Cumeeira/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Conectar' }));

    expect(screen.getByText('Escolha ao menos um escopo.')).toBeTruthy();
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  it('limite do plano Free mostra a mensagem com a indicação do Norte+', async () => {
    abrir([CONEXAO_SOLARIO], {
      'GET /instituicoes': () => responderJson(200, CATALOGO),
      'POST /conexoes': () =>
        responderJson(403, {
          codigo: 'LIMITE_PLANO',
          mensagem: MENSAGEM_LIMITE_CONEXOES,
          detalhes: [],
        }),
    });
    await abrirFormulario();

    fireEvent.click(screen.getByRole('radio', { name: /Corretora Cumeeira/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Investimentos/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Conectar' }));

    expect(await screen.findByText('Limite do plano Free')).toBeTruthy();
    expect(screen.getByText(MENSAGEM_LIMITE_CONEXOES).textContent).toContain('Norte+');
    expect(screen.getByRole('radio', { name: /Corretora Cumeeira/ })).toBeTruthy();
  });

  it('recusa da API em uma ação mostra a mensagem', async () => {
    abrir([CONEXAO_SOLARIO], {
      'POST /conexoes/x-solario/sincronizar': () =>
        responderJson(409, {
          codigo: 'CONFLITO',
          mensagem: 'Conexão expirada não sincroniza.',
          detalhes: [],
        }),
    });

    const solario = within(await screen.findByRole('listitem', { name: 'Banco Solário' }));
    fireEvent.click(solario.getByRole('button', { name: 'Sincronizar' }));

    expect(await solario.findByText('Conexão expirada não sincroniza.')).toBeTruthy();
  });

  it('erro ao carregar a lista mostra a mensagem da API', async () => {
    abrir([], {
      'GET /conexoes': () =>
        responderJson(500, {
          codigo: 'ERRO_INTERNO',
          mensagem: 'Erro interno. Tente novamente mais tarde.',
          detalhes: [],
        }),
    });

    expect(await screen.findByText('Erro interno. Tente novamente mais tarde.')).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy(),
    );
  });
});
