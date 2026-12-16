import type {
  CategoriaResposta,
  InstituicaoResposta,
  MetricasResposta,
  Paginado,
  RegraCategorizacaoResposta,
  UsuarioAdminResposta,
} from '@norte/domain';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { salvarToken } from '../../api/sessao';
import { ME_ADMIN, renderizarRotas, responderJson, simularApi } from '../../testes/apoio';

const METRICAS: MetricasResposta = {
  usuarios: 3,
  taxaCategorizacaoAutomatica: 75,
  conexoesPorInstituicao: [
    { instituicaoId: 'i-solario', nome: 'Banco Solário', quantidade: 3 },
    { instituicaoId: 'i-trocado', nome: 'Carteira Trocado', quantidade: 1 },
  ],
};

const CAMILA: UsuarioAdminResposta = {
  id: 'u-camila',
  nome: 'Camila Duarte',
  email: 'camila@norte.example',
  papelSistema: 'USUARIO',
  status: 'ATIVO',
  criadoEm: '2026-12-01T12:00:00.000Z',
  espacoId: 'e-camila',
  espaco: 'Espaço de Camila',
  papelEspaco: 'TITULAR',
  plano: 'FREE',
};

const MARCOS: UsuarioAdminResposta = {
  ...CAMILA,
  id: 'u-marcos',
  nome: 'Marcos Leal',
  email: 'marcos@norte.example',
  status: 'BLOQUEADO',
  espacoId: 'e-marcos',
  espaco: 'Espaço de Marcos',
  plano: 'NORTE_PLUS',
};

const ADMINISTRADOR: UsuarioAdminResposta = {
  ...CAMILA,
  id: 'u-admin',
  nome: 'Admin Norte',
  email: 'admin@norte.example',
  papelSistema: 'ADMIN',
  espacoId: null,
  espaco: null,
  papelEspaco: null,
  plano: null,
};

const USUARIOS: Paginado<UsuarioAdminResposta> = {
  itens: [CAMILA, MARCOS, ADMINISTRADOR],
  pagina: 1,
  tamanho: 20,
  total: 3,
};

const INSTITUICOES: InstituicaoResposta[] = [
  { id: 'i-solario', nome: 'Banco Solário', tipo: 'BANCO', ativa: true },
  { id: 'i-trocado', nome: 'Carteira Trocado', tipo: 'CARTEIRA', ativa: false },
];

const CATEGORIAS: CategoriaResposta[] = [
  { id: 'c-alimentacao', nome: 'Alimentação' },
  { id: 'c-mercado', nome: 'Mercado' },
];

const REGRAS: RegraCategorizacaoResposta[] = [
  {
    id: 'r-mercado',
    categoriaId: 'c-mercado',
    categoria: 'Mercado',
    padraoDescricao: 'supermercado',
    ordem: 10,
  },
];

function simularAdmin(extras: Record<string, () => Response> = {}) {
  salvarToken('token');
  return simularApi({
    'GET /me': () => responderJson(200, ME_ADMIN),
    'GET /admin/metricas': () => responderJson(200, METRICAS),
    'GET /admin/usuarios': () => responderJson(200, USUARIOS),
    'GET /admin/instituicoes': () => responderJson(200, INSTITUICOES),
    'GET /admin/categorias': () => responderJson(200, CATEGORIAS),
    'GET /admin/regras-categorizacao': () => responderJson(200, REGRAS),
    ...extras,
  });
}

function chamadas(fetch: ReturnType<typeof simularApi>, metodo: string) {
  return fetch.mock.calls.filter(([, init]) => init?.method === metodo);
}

function corpoDaChamada(fetch: ReturnType<typeof simularApi>, metodo: string): unknown {
  return JSON.parse(String(chamadas(fetch, metodo)[0]?.[1]?.body));
}

function itemDe(titulo: string): HTMLElement {
  return screen.getByRole('heading', { name: titulo }).closest('li') as HTMLElement;
}

function secaoDe(titulo: string): HTMLElement {
  return screen.getByRole('heading', { name: titulo, level: 2 }).closest('section') as HTMLElement;
}

describe('tela de administração', () => {
  it('mostra as métricas em texto e os usuários sem dado financeiro', async () => {
    simularAdmin();
    renderizarRotas('/admin');

    expect(await screen.findByRole('heading', { name: 'Administração' })).toBeTruthy();
    const rotuloTaxa = await screen.findByText('Categorização automática');
    const metricas = within(rotuloTaxa.closest('dl') as HTMLElement);
    expect(metricas.getByText('3')).toBeTruthy();
    expect(screen.getByText('75% das transações foram categorizadas automaticamente')).toBeTruthy();
    expect(screen.getByText('Banco Solário: 3 conexões')).toBeTruthy();
    expect(screen.getByText('Carteira Trocado: 1 conexão')).toBeTruthy();

    const camila = within(await esperarItem('Camila Duarte'));
    expect(camila.getByText('camila@norte.example')).toBeTruthy();
    expect(camila.getByText('Ativo')).toBeTruthy();
    expect(camila.getByText('Usuário · Espaço de Camila · Titular · Plano Free')).toBeTruthy();
    expect(within(itemDe('Marcos Leal')).getByText('Bloqueado')).toBeTruthy();
    expect(within(itemDe('Admin Norte')).getByText('Administrador · Sem espaço')).toBeTruthy();
    expect(screen.queryByLabelText('Plano do espaço de Admin Norte')).toBeNull();
  });

  it('mostra a mensagem da API quando as métricas não carregam', async () => {
    simularAdmin({
      'GET /admin/metricas': () =>
        responderJson(500, {
          codigo: 'ERRO_INTERNO',
          mensagem: 'Erro inesperado ao ler as métricas.',
          detalhes: [],
        }),
    });
    renderizarRotas('/admin');

    expect(await screen.findByText('Não foi possível carregar.')).toBeTruthy();
    expect(screen.getByText('Erro inesperado ao ler as métricas.')).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'Camila Duarte' })).toBeTruthy();
  });

  it('alterar o plano envia só o plano e confirma a mudança', async () => {
    const fetch = simularAdmin({
      'PATCH /admin/usuarios/u-camila': () =>
        responderJson(200, { ...CAMILA, plano: 'NORTE_PLUS' }),
    });
    renderizarRotas('/admin');

    const camila = within(await esperarItem('Camila Duarte'));
    const botao = camila.getByRole('button', { name: 'Alterar plano de Camila Duarte' });
    expect((botao as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(camila.getByLabelText('Plano do espaço de Camila Duarte'), {
      target: { value: 'NORTE_PLUS' },
    });
    fireEvent.click(botao);

    expect(await camila.findByText('Plano de Camila Duarte alterado para Norte+.')).toBeTruthy();
    expect(corpoDaChamada(fetch, 'PATCH')).toEqual({ plano: 'NORTE_PLUS' });
  });

  it('mostra a mensagem do 409 ao lado do usuário', async () => {
    simularAdmin({
      'PATCH /admin/usuarios/u-camila': () =>
        responderJson(409, {
          codigo: 'CONFLITO',
          mensagem: 'Não é possível alterar um administrador.',
          detalhes: [],
        }),
    });
    renderizarRotas('/admin');

    const camila = within(await esperarItem('Camila Duarte'));
    fireEvent.change(camila.getByLabelText('Plano do espaço de Camila Duarte'), {
      target: { value: 'NORTE_PLUS' },
    });
    fireEvent.click(camila.getByRole('button', { name: 'Alterar plano de Camila Duarte' }));

    expect(await camila.findByText('Não é possível alterar um administrador.')).toBeTruthy();
    expect(within(itemDe('Marcos Leal')).queryByRole('alert')).toBeNull();
  });

  it('bloquear envia o status BLOQUEADO e desbloquear envia ATIVO', async () => {
    const fetch = simularAdmin({
      'PATCH /admin/usuarios/u-camila': () =>
        responderJson(200, { ...CAMILA, status: 'BLOQUEADO' }),
      'PATCH /admin/usuarios/u-marcos': () => responderJson(200, { ...MARCOS, status: 'ATIVO' }),
    });
    renderizarRotas('/admin');
    await esperarItem('Camila Duarte');

    fireEvent.click(screen.getByRole('button', { name: 'Bloquear Camila Duarte' }));
    expect(await screen.findByText('Camila Duarte foi bloqueado.')).toBeTruthy();
    expect(corpoDaChamada(fetch, 'PATCH')).toEqual({ status: 'BLOQUEADO' });

    fireEvent.click(screen.getByRole('button', { name: 'Desbloquear Marcos Leal' }));
    expect(await screen.findByText('Marcos Leal foi desbloqueado.')).toBeTruthy();
    expect(JSON.parse(String(chamadas(fetch, 'PATCH')[1]?.[1]?.body))).toEqual({
      status: 'ATIVO',
    });
  });

  it('desativar uma instituição envia ativa falso', async () => {
    const fetch = simularAdmin({
      'PATCH /admin/instituicoes/i-solario': () =>
        responderJson(200, { ...INSTITUICOES[0], ativa: false }),
    });
    renderizarRotas('/admin');

    const solario = within(await esperarItem('Banco Solário', 'Instituições'));
    expect(solario.getByText('Banco')).toBeTruthy();
    expect(solario.getByText('Ativa')).toBeTruthy();
    expect(within(itemDe('Carteira Trocado')).getByText('Inativa')).toBeTruthy();
    fireEvent.click(solario.getByRole('button', { name: 'Desativar Banco Solário' }));

    await vi.waitFor(() => expect(chamadas(fetch, 'PATCH')).toHaveLength(1));
    expect(corpoDaChamada(fetch, 'PATCH')).toEqual({ ativa: false });
  });

  it('criar instituição valida os campos antes de enviar e depois envia o corpo completo', async () => {
    const fetch = simularAdmin({
      'POST /admin/instituicoes': () =>
        responderJson(201, {
          id: 'i-novo',
          nome: 'Corretora Aurora',
          tipo: 'CORRETORA',
          ativa: true,
        }),
    });
    renderizarRotas('/admin');
    await esperarItem('Banco Solário', 'Instituições');

    fireEvent.click(screen.getByRole('button', { name: 'Criar instituição' }));
    expect(screen.getByText('Informe o nome da instituição.')).toBeTruthy();
    expect(screen.getByText('Escolha o tipo da instituição.')).toBeTruthy();
    expect(chamadas(fetch, 'POST')).toHaveLength(0);

    fireEvent.change(screen.getByLabelText('Nome da instituição'), {
      target: { value: 'Corretora Aurora' },
    });
    fireEvent.change(screen.getByLabelText('Tipo da instituição'), {
      target: { value: 'CORRETORA' },
    });
    expect((screen.getByLabelText('Ativa') as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Criar instituição' }));

    expect(await screen.findByText('Instituição criada.')).toBeTruthy();
    expect(corpoDaChamada(fetch, 'POST')).toEqual({
      nome: 'Corretora Aurora',
      tipo: 'CORRETORA',
      ativa: true,
    });
  });

  it('editar uma categoria envia só o nome', async () => {
    const fetch = simularAdmin({
      'PATCH /admin/categorias/c-alimentacao': () =>
        responderJson(200, { id: 'c-alimentacao', nome: 'Restaurantes' }),
    });
    renderizarRotas('/admin');
    await esperarItem('Alimentação', 'Categorias');

    fireEvent.click(screen.getByRole('button', { name: 'Editar categoria Alimentação' }));
    fireEvent.change(screen.getByLabelText('Nome da categoria Alimentação'), {
      target: { value: 'Restaurantes' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await vi.waitFor(() => expect(chamadas(fetch, 'PATCH')).toHaveLength(1));
    expect(corpoDaChamada(fetch, 'PATCH')).toEqual({ nome: 'Restaurantes' });
  });

  it('criar regra envia a ordem como número inteiro e recusa ordem inválida', async () => {
    const fetch = simularAdmin({
      'POST /admin/regras-categorizacao': () =>
        responderJson(201, {
          id: 'r-padaria',
          categoriaId: 'c-alimentacao',
          categoria: 'Alimentação',
          padraoDescricao: 'padaria',
          ordem: 20,
        }),
    });
    renderizarRotas('/admin');
    await esperarItem('supermercado', 'Regras de categorização');

    const formulario = within(
      screen.getByRole('heading', { name: 'Nova regra' }).closest('form') as HTMLElement,
    );
    fireEvent.change(formulario.getByLabelText('Padrão da descrição'), {
      target: { value: 'padaria' },
    });
    fireEvent.change(formulario.getByLabelText('Categoria da regra'), {
      target: { value: 'c-alimentacao' },
    });
    fireEvent.change(formulario.getByLabelText('Ordem'), { target: { value: '1,5' } });
    fireEvent.click(formulario.getByRole('button', { name: 'Criar regra' }));

    expect(formulario.getByText('Informe um número inteiro maior ou igual a 1.')).toBeTruthy();
    expect(chamadas(fetch, 'POST')).toHaveLength(0);

    fireEvent.change(formulario.getByLabelText('Ordem'), { target: { value: '20' } });
    fireEvent.click(formulario.getByRole('button', { name: 'Criar regra' }));

    expect(await screen.findByText('Regra criada.')).toBeTruthy();
    expect(corpoDaChamada(fetch, 'POST')).toEqual({
      categoriaId: 'c-alimentacao',
      padraoDescricao: 'padaria',
      ordem: 20,
    });
  });

  it('excluir regra pede confirmação antes de enviar o DELETE', async () => {
    const fetch = simularAdmin({
      'DELETE /admin/regras-categorizacao/r-mercado': () => responderJson(204),
    });
    renderizarRotas('/admin');
    await esperarItem('supermercado', 'Regras de categorização');

    fireEvent.click(screen.getByRole('button', { name: 'Excluir regra supermercado' }));
    expect(screen.getByText('Excluir a regra “supermercado”?')).toBeTruthy();
    expect(screen.getByText(/transações já importadas continuam/)).toBeTruthy();
    expect(chamadas(fetch, 'DELETE')).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Excluir regra' }));

    await vi.waitFor(() => expect(chamadas(fetch, 'DELETE')).toHaveLength(1));
  });
});

async function esperarItem(titulo: string, secao?: string): Promise<HTMLElement> {
  const cabecalho = await screen.findByRole('heading', { name: titulo });
  if (secao) {
    await screen.findByRole('heading', { name: secao, level: 2 });
    return within(secaoDe(secao))
      .getByRole('heading', { name: titulo })
      .closest('li') as HTMLElement;
  }
  return cabecalho.closest('li') as HTMLElement;
}
