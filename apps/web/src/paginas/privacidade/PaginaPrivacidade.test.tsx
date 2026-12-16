import type {
  ConexaoResposta,
  EspacoResposta,
  Paginado,
  RegistroAuditoriaResposta,
} from '@norte/domain';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { obterToken, salvarToken } from '../../api/sessao';
import {
  ME_CAMILA,
  SEM_ALERTAS,
  renderizarRotas,
  responderJson,
  simularApi,
} from '../../testes/apoio';

function criarConexao(parcial: Partial<ConexaoResposta>): ConexaoResposta {
  return {
    id: 'cx-solario',
    instituicaoId: 'i-solario',
    instituicao: 'Banco Solário',
    tipoInstituicao: 'BANCO',
    usuarioId: 'u-camila',
    usuario: 'Camila Duarte',
    escopos: ['CONTAS', 'CARTOES'],
    status: 'ATIVA',
    consentidoEm: '2026-12-15T15:00:00.000Z',
    expiraEm: '2027-12-15T15:00:00.000Z',
    ultimaSincEm: '2026-12-15T15:00:00.000Z',
    ...parcial,
  };
}

const CONEXOES: ConexaoResposta[] = [
  criarConexao({}),
  criarConexao({
    id: 'cx-trocado',
    instituicaoId: 'i-trocado',
    instituicao: 'Carteira Trocado',
    tipoInstituicao: 'CARTEIRA',
    usuarioId: 'u-leticia',
    usuario: 'Letícia Pires',
    escopos: ['CONTAS'],
  }),
];

const AUDITORIA: Paginado<RegistroAuditoriaResposta> = {
  itens: [
    {
      id: 'a-1',
      espacoId: 'e-camila',
      usuarioId: 'u-camila',
      usuario: 'Camila Duarte',
      acao: 'CONEXAO_CRIADA',
      detalhe: 'Banco Solário',
      criadoEm: '2026-12-15T15:04:00.000Z',
    },
    {
      id: 'a-2',
      espacoId: 'e-camila',
      usuarioId: null,
      usuario: null,
      acao: 'CONTA_EXCLUIDA',
      detalhe: null,
      criadoEm: '2026-12-14T10:00:00.000Z',
    },
  ],
  pagina: 1,
  tamanho: 20,
  total: 2,
};

const ESPACO_SOZINHA: EspacoResposta = {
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

function simularPrivacidade(extras: Record<string, () => Response> = {}) {
  salvarToken('token-da-camila');
  return simularApi({
    'GET /me': () => responderJson(200, ME_CAMILA),
    'GET /alertas': () => responderJson(200, SEM_ALERTAS),
    'GET /conexoes': () => responderJson(200, CONEXOES),
    'GET /privacidade/auditoria': () => responderJson(200, AUDITORIA),
    'GET /espaco': () => responderJson(200, ESPACO_SOZINHA),
    ...extras,
  });
}

function houveChamada(fetch: ReturnType<typeof simularApi>, metodo: string, caminho: string) {
  return fetch.mock.calls.some(
    ([url, init]) => (init?.method ?? 'GET') === metodo && String(url).includes(caminho),
  );
}

describe('central de privacidade', () => {
  it('lista os consentimentos e a trilha de auditoria', async () => {
    simularPrivacidade();
    renderizarRotas('/privacidade');

    const solario = within(
      (await screen.findByText('Banco Solário', { selector: 'p.font-medium' })).closest(
        'li',
      ) as HTMLElement,
    );
    expect(solario.getByText('Contas, Cartões')).toBeTruthy();
    expect(solario.getByText('15/12/2026')).toBeTruthy();
    expect(solario.getByText('15/12/2027')).toBeTruthy();
    expect(solario.getByText('Ativa')).toBeTruthy();
    expect(solario.getByText(/Camila Duarte/)).toBeTruthy();

    expect(await screen.findByText('Conexão criada')).toBeTruthy();
    expect(screen.getByText('15/12/2026, 12:04')).toBeTruthy();
    expect(screen.getByText('Por uma conta excluída')).toBeTruthy();
  });

  it('mostra a mensagem da API quando os consentimentos não carregam', async () => {
    simularPrivacidade({
      'GET /conexoes': () =>
        responderJson(500, { codigo: 'ERRO_INTERNO', mensagem: 'Erro interno.', detalhes: [] }),
    });
    renderizarRotas('/privacidade');

    expect(await screen.findByText('Erro interno.')).toBeTruthy();
    expect(screen.getByText('Não foi possível carregar.')).toBeTruthy();
  });

  it('revogar aparece só para quem consentiu e pede confirmação', async () => {
    const fetch = simularPrivacidade({ 'DELETE /conexoes/cx-solario': () => responderJson(204) });
    renderizarRotas('/privacidade');

    await screen.findByText('Carteira Trocado');
    expect(
      screen.queryByRole('button', { name: /Revogar consentimento de Carteira Trocado/ }),
    ).toBeNull();
    expect(
      screen.getByText('Só Letícia Pires, que deu o consentimento, pode revogá-lo.'),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Revogar consentimento de Banco Solário' }));
    expect(houveChamada(fetch, 'DELETE', '/conexoes/')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar revogação' }));

    await vi.waitFor(() =>
      expect(houveChamada(fetch, 'DELETE', '/conexoes/cx-solario')).toBe(true),
    );
  });

  it('exporta em CSV pelo formato da consulta', async () => {
    // O jsdom não tem URL.createObjectURL, que o download usa.
    const { createObjectURL, revokeObjectURL } = URL;
    URL.createObjectURL = vi.fn(() => 'blob:exportacao');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    try {
      const fetch = simularPrivacidade({
        'GET /privacidade/exportacao': () => new Response('data;descricao\n', { status: 200 }),
      });
      renderizarRotas('/privacidade');

      fireEvent.click(await screen.findByRole('button', { name: 'Exportar em CSV' }));

      expect(await screen.findByText('Arquivo baixado.')).toBeTruthy();
      expect(houveChamada(fetch, 'GET', '/privacidade/exportacao?formato=csv')).toBe(true);
    } finally {
      URL.createObjectURL = createObjectURL;
      URL.revokeObjectURL = revokeObjectURL;
    }
  });

  it('excluir a conta exige digitar a confirmação, explica a R15 e volta para o login', async () => {
    const fetch = simularPrivacidade({ 'DELETE /me': () => responderJson(204) });
    const { roteador } = renderizarRotas('/privacidade');

    fireEvent.click(await screen.findByRole('button', { name: 'Excluir minha conta' }));
    expect(
      await screen.findByText(/Você é o único membro: saem o espaço e todos os dados dele/),
    ).toBeTruthy();

    const confirmar = screen.getByRole('button', { name: 'Excluir conta definitivamente' });
    expect((confirmar as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(confirmar);
    expect(houveChamada(fetch, 'DELETE', '/me')).toBe(false);

    fireEvent.change(screen.getByLabelText('Digite EXCLUIR para confirmar'), {
      target: { value: 'EXCLUIR' },
    });
    fireEvent.click(confirmar);

    await vi.waitFor(() => expect(roteador.state.location.pathname).toBe('/login'));
    expect(houveChamada(fetch, 'DELETE', '/me')).toBe(true);
    expect(obterToken()).toBeNull();
  });

  it('com outro membro, a confirmação explica que o segundo titular vira titular', async () => {
    simularPrivacidade({
      'GET /espaco': () =>
        responderJson(200, {
          ...ESPACO_SOZINHA,
          membros: [
            ...ESPACO_SOZINHA.membros,
            {
              usuarioId: 'u-bruno',
              nome: 'Bruno Lima',
              email: 'bruno@norte.example',
              papel: 'SEGUNDO_TITULAR',
            },
          ],
        }),
    });
    renderizarRotas('/privacidade');

    fireEvent.click(await screen.findByRole('button', { name: 'Excluir minha conta' }));

    expect(
      await screen.findByText('O segundo titular passa a ser o titular do espaço.'),
    ).toBeTruthy();
    expect(
      screen.getByText(/As conexões que você consentiu são apagadas por inteiro/),
    ).toBeTruthy();
  });
});
