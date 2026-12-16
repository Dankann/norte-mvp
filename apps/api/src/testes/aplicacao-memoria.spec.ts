import { jest } from '@jest/globals';
import type {
  AlertaResposta,
  ConexaoResposta,
  EnvelopeResposta,
  Paginado,
  ResumoResposta,
  TokenResposta,
  TransacaoResposta,
} from '@norte/domain';
import { INSTITUICAO_IDS, USUARIOS, USUARIO_IDS } from '@norte/fixtures';
import { criarAplicacaoEmMemoria, type AplicacaoEmMemoria } from './aplicacao-memoria.js';

const AGORA = new Date('2026-12-15T15:00:00.000Z');

const SO_DATE = [
  'hrtime',
  'nextTick',
  'performance',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
] as const;

function criarContador(prefixo: string): () => string {
  let proximo = 1;
  return () => `${prefixo}-0000-4000-8000-${(proximo++).toString(16).padStart(12, '0')}`;
}

interface Resposta<T> {
  status: number;
  corpo: T;
  texto: string;
  tipo: string;
}

interface OpcoesPedido {
  metodo?: string;
  token?: string;
  corpo?: unknown;
}

describe('API sobre HTTP com o banco em memória', () => {
  let aplicacao: AplicacaoEmMemoria;

  beforeEach(async () => {
    jest.useFakeTimers({ now: AGORA, doNotFake: [...SO_DATE] });
    aplicacao = await criarAplicacaoEmMemoria({
      agora: AGORA,
      gerarId: criarContador('20000000'),
      gerarIdRegistro: criarContador('60000000'),
    });
  });

  afterEach(async () => {
    await aplicacao.fechar();
    jest.useRealTimers();
  });

  async function pedir<T = unknown>(
    caminho: string,
    { metodo = 'GET', token, corpo }: OpcoesPedido = {},
  ): Promise<Resposta<T>> {
    const headers: Record<string, string> = {};
    if (token) {
      headers['authorization'] = `Bearer ${token}`;
    }
    if (corpo !== undefined) {
      headers['content-type'] = 'application/json';
    }
    const resposta = await fetch(`${aplicacao.base}${caminho}`, {
      method: metodo,
      headers,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    const texto = await resposta.text();
    const tipo = resposta.headers.get('content-type') ?? '';
    return {
      status: resposta.status,
      texto,
      tipo,
      corpo: (tipo.includes('json') && texto ? JSON.parse(texto) : texto) as T,
    };
  }

  async function entrar(chave: (typeof USUARIOS)[number]['chave']): Promise<string> {
    const usuario = USUARIOS.find((candidato) => candidato.chave === chave);
    if (!usuario) {
      throw new Error(`Usuário ${chave} fora da demonstração.`);
    }
    const { corpo, status } = await pedir<TokenResposta>('/auth/login', {
      metodo: 'POST',
      corpo: { email: usuario.email, senha: usuario.senhaDemonstracao },
    });
    expect(status).toBe(200);
    return corpo.token;
  }

  async function resumoDe(token: string): Promise<ResumoResposta> {
    const { corpo, status } = await pedir<ResumoResposta>('/resumo', { token });
    expect(status).toBe(200);
    return corpo;
  }

  it.each(USUARIOS.map((usuario) => [usuario.chave] as const))(
    'login de %s devolve 200 com token',
    async (chave) => {
      expect((await entrar(chave)).length).toBeGreaterThan(20);
    },
  );

  it('recusa a senha errada com 401', async () => {
    const { status } = await pedir('/auth/login', {
      metodo: 'POST',
      corpo: { email: 'camila@norte.example', senha: 'errada-errada' },
    });
    expect(status).toBe(401);
  });

  it.each([
    ['camila', 3_625_000, 170_150, 124_850, 73_600, 92, 3],
    ['rodrigo', 1_087_000, 163_520, 423_480, 131_460, 109, 4],
    ['leticia', 1_087_000, 163_520, 423_480, 131_460, 109, 4],
  ] as const)(
    'resumo, envelope e alertas de %s',
    async (chave, saldo, comprometido, livre, consumo, percentual, alertas) => {
      const token = await entrar(chave);
      const resumo = await resumoDe(token);
      expect(resumo.saldoConsolidadoCentavos).toBe(saldo);
      expect(resumo.comprometido30Centavos).toBe(comprometido);
      expect(resumo.livreParaGastarCentavos).toBe(livre);

      const envelopes = await pedir<EnvelopeResposta[]>('/envelopes', { token });
      expect(envelopes.status).toBe(200);
      expect(envelopes.corpo).toHaveLength(1);
      expect(envelopes.corpo[0]?.consumoCentavos).toBe(consumo);
      expect(envelopes.corpo[0]?.percentual).toBe(percentual);

      const lista = await pedir<Paginado<AlertaResposta>>('/alertas', { token });
      expect(lista.status).toBe(200);
      expect(lista.corpo.total).toBe(alertas);
    },
  );

  it('Marcos: resumo negativo, 1 alerta e conexão nova recusada pelo plano Free', async () => {
    const token = await entrar('marcos');
    const resumo = await resumoDe(token);
    expect(resumo.saldoConsolidadoCentavos).toBe(143_030);
    expect(resumo.comprometido30Centavos).toBe(200_010);
    expect(resumo.livreParaGastarCentavos).toBe(-56_980);

    const alertas = await pedir<Paginado<AlertaResposta>>('/alertas', { token });
    expect(alertas.corpo.total).toBe(1);

    const conexao = await pedir<{ codigo: string }>('/conexoes', {
      metodo: 'POST',
      token,
      corpo: { instituicaoId: INSTITUICAO_IDS.timbira, escopos: ['CONTAS'], prazoMeses: 12 },
    });
    expect(conexao.status).toBe(403);
    expect(conexao.corpo.codigo).toBe('LIMITE_PLANO');
  });

  it('o administrador não tem resumo financeiro', async () => {
    const { status } = await pedir('/resumo', { token: await entrar('admin') });
    expect(status).toBe(403);
  });

  it('exige token nas rotas autenticadas', async () => {
    expect((await pedir('/resumo')).status).toBe(401);
  });

  it('conectar a Carteira Trocado soma o mesmo valor ao saldo e ao livre para gastar', async () => {
    const token = await entrar('camila');
    const antes = await resumoDe(token);
    const nova = await pedir<ConexaoResposta>('/conexoes', {
      metodo: 'POST',
      token,
      corpo: { instituicaoId: INSTITUICAO_IDS.trocado, escopos: ['CONTAS'], prazoMeses: 12 },
    });
    expect(nova.status).toBe(201);
    const depois = await resumoDe(token);
    const ganho = depois.saldoConsolidadoCentavos - antes.saldoConsolidadoCentavos;
    expect(ganho).toBeGreaterThan(0);
    expect(depois.livreParaGastarCentavos - antes.livreParaGastarCentavos).toBe(ganho);
  });

  it('Rodrigo não revoga a conexão que Letícia consentiu', async () => {
    const token = await entrar('rodrigo');
    const { corpo } = await pedir<ConexaoResposta[]>('/conexoes', { token });
    const deLeticia = corpo.find((conexao) => conexao.usuarioId === USUARIO_IDS.leticia);
    if (!deLeticia) {
      throw new Error('A demonstração deveria ter uma conexão de Letícia.');
    }
    const { status } = await pedir(`/conexoes/${deLeticia.id}`, { metodo: 'DELETE', token });
    expect(status).toBe(403);
  });

  it('conexões: sincroniza, renova e revoga a própria conexão', async () => {
    const token = await entrar('camila');
    const { corpo } = await pedir<ConexaoResposta[]>('/conexoes', { token });
    const id = corpo[0]?.id;
    expect((await pedir(`/conexoes/${id}/sincronizar`, { metodo: 'POST', token })).status).toBe(
      200,
    );
    const renovada = await pedir(`/conexoes/${id}/renovar`, {
      metodo: 'POST',
      token,
      corpo: { prazoMeses: 6 },
    });
    expect(renovada.status).toBe(200);
    expect((await pedir(`/conexoes/${id}`, { metodo: 'DELETE', token })).status).toBe(204);
    const restantes = await pedir<ConexaoResposta[]>('/conexoes', { token });
    expect(restantes.corpo.find((conexao) => conexao.id === id)?.status).toBe('REVOGADA');
  });

  it('leituras do espaço, de contas, transações, comprometido e catálogo respondem 2xx', async () => {
    const token = await entrar('camila');
    for (const caminho of [
      '/me',
      '/espaco',
      '/contas',
      '/instituicoes',
      '/categorias',
      '/comprometido?dias=30',
      '/transacoes',
      '/transacoes?q=mercado&pagina=1&tamanho=5',
      '/privacidade/auditoria',
      '/privacidade/exportacao?formato=json',
      '/privacidade/exportacao?formato=csv',
    ]) {
      const { status } = await pedir(caminho, { token });
      expect({ caminho, status }).toEqual({ caminho, status: 200 });
    }
    const csv = await pedir('/privacidade/exportacao?formato=csv', { token });
    expect(csv.tipo).toContain('text/csv');
    expect(csv.texto.length).toBeGreaterThan(0);
  });

  it('transações: reclassifica uma e marca a categoria como manual', async () => {
    const token = await entrar('camila');
    const { corpo } = await pedir<Paginado<TransacaoResposta>>('/transacoes?tamanho=100', {
      token,
    });
    const transacao = corpo.itens.find((item) => !item.categoriaManual);
    const outra = (await pedir<{ id: string }[]>('/categorias', { token })).corpo.find(
      (categoria) => categoria.id !== transacao?.categoriaId,
    );
    const resposta = await pedir<TransacaoResposta>(`/transacoes/${transacao?.id}`, {
      metodo: 'PATCH',
      token,
      corpo: { categoriaId: outra?.id },
    });
    expect(resposta.status).toBe(200);
    expect(resposta.corpo.categoriaManual).toBe(true);
    expect(resposta.corpo.categoriaId).toBe(outra?.id);
  });

  it('envelopes: cria, repete (409), altera e apaga', async () => {
    const token = await entrar('marcos');
    const categorias = await pedir<{ id: string }[]>('/categorias', { token });
    const categoriaId = categorias.corpo[0]?.id;
    const novo = { categoriaId, mes: '2026-12', limiteCentavos: 50_000 };
    const criado = await pedir<EnvelopeResposta>('/envelopes', {
      metodo: 'POST',
      token,
      corpo: novo,
    });
    expect(criado.status).toBe(201);
    expect((await pedir('/envelopes', { metodo: 'POST', token, corpo: novo })).status).toBe(409);
    const alterado = await pedir<EnvelopeResposta>(`/envelopes/${criado.corpo.id}`, {
      metodo: 'PATCH',
      token,
      corpo: { limiteCentavos: 80_000 },
    });
    expect(alterado.status).toBe(200);
    expect(alterado.corpo.limiteCentavos).toBe(80_000);
    expect((await pedir(`/envelopes/${criado.corpo.id}`, { metodo: 'DELETE', token })).status).toBe(
      204,
    );
  });

  it('alertas: marca um como lido', async () => {
    const token = await entrar('camila');
    const { corpo } = await pedir<Paginado<AlertaResposta>>('/alertas', { token });
    const alerta = corpo.itens[0];
    const resposta = await pedir<AlertaResposta>(`/alertas/${alerta?.id}`, {
      metodo: 'PATCH',
      token,
      corpo: { lido: true },
    });
    expect(resposta.status).toBe(200);
    expect(resposta.corpo.lido).toBe(true);
  });

  it('cadastro cria o usuário com um espaço Free', async () => {
    const cadastro = await pedir<TokenResposta>('/auth/cadastro', {
      metodo: 'POST',
      corpo: { nome: 'Beatriz Souza', email: 'beatriz@norte.example', senha: 'senha-da-beatriz' },
    });
    expect(cadastro.status).toBe(201);
    const me = await pedir<{ espaco: { plano: string } | null }>('/me', {
      token: cadastro.corpo.token,
    });
    expect(me.corpo.espaco?.plano).toBe('FREE');
    const repetido = await pedir('/auth/cadastro', {
      metodo: 'POST',
      corpo: { nome: 'Outra', email: 'beatriz@norte.example', senha: 'senha-da-beatriz' },
    });
    expect(repetido.status).toBe(409);
  });

  it('convite: o titular convida, o novo usuário aceita e o titular remove o membro', async () => {
    const token = await entrar('camila');
    const convite = await pedir<{ token: string }>('/espaco/convites', {
      metodo: 'POST',
      token,
      corpo: { email: 'novo@norte.example' },
    });
    expect(convite.status).toBe(201);
    const aceite = await pedir<TokenResposta>(`/convites/${convite.corpo.token}/aceitar`, {
      metodo: 'POST',
      corpo: { nome: 'Novo Membro', senha: 'senha-do-novo' },
    });
    expect(aceite.status).toBe(200);
    const espaco = await pedir<{ membros: { usuarioId: string; email: string }[] }>('/espaco', {
      token,
    });
    const membro = espaco.corpo.membros.find((m) => m.email === 'novo@norte.example');
    expect(membro).toBeDefined();
    const remocao = await pedir(`/espaco/membros/${membro?.usuarioId}`, {
      metodo: 'DELETE',
      token,
    });
    expect(remocao.status).toBe(204);
  });

  it('exclusão de conta: Letícia sai e o espaço de Rodrigo continua', async () => {
    const token = await entrar('leticia');
    expect((await pedir('/me', { metodo: 'DELETE', token })).status).toBe(204);
    const rodrigo = await entrar('rodrigo');
    const espaco = await pedir<{ membros: unknown[] }>('/espaco', { token: rodrigo });
    expect(espaco.corpo.membros).toHaveLength(1);
  });

  it('administrador: métricas, usuários, catálogo e regras respondem 2xx', async () => {
    const token = await entrar('admin');
    for (const caminho of [
      '/admin/metricas',
      '/admin/usuarios',
      '/admin/instituicoes',
      '/admin/categorias',
      '/admin/regras-categorizacao',
    ]) {
      const { status } = await pedir(caminho, { token });
      expect({ caminho, status }).toEqual({ caminho, status: 200 });
    }

    const instituicao = await pedir<{ id: string }>('/admin/instituicoes', {
      metodo: 'POST',
      token,
      corpo: { nome: 'Banco Novo', tipo: 'BANCO' },
    });
    expect(instituicao.status).toBe(201);
    const alterada = await pedir(`/admin/instituicoes/${instituicao.corpo.id}`, {
      metodo: 'PATCH',
      token,
      corpo: { ativa: false },
    });
    expect(alterada.status).toBe(200);

    const categoria = await pedir<{ id: string }>('/admin/categorias', {
      metodo: 'POST',
      token,
      corpo: { nome: 'Pets' },
    });
    expect(categoria.status).toBe(201);
    expect(
      (await pedir('/admin/categorias', { metodo: 'POST', token, corpo: { nome: 'Pets' } })).status,
    ).toBe(409);
    expect(
      (
        await pedir(`/admin/categorias/${categoria.corpo.id}`, {
          metodo: 'PATCH',
          token,
          corpo: { nome: 'Animais' },
        })
      ).status,
    ).toBe(200);

    const regra = await pedir<{ id: string }>('/admin/regras-categorizacao', {
      metodo: 'POST',
      token,
      corpo: { categoriaId: categoria.corpo.id, padraoDescricao: 'petshop', ordem: 99 },
    });
    expect(regra.status).toBe(201);
    expect(
      (await pedir(`/admin/regras-categorizacao/${regra.corpo.id}`, { metodo: 'DELETE', token }))
        .status,
    ).toBe(204);

    const bloqueio = await pedir(`/admin/usuarios/${USUARIO_IDS.marcos}`, {
      metodo: 'PATCH',
      token,
      corpo: { status: 'BLOQUEADO', plano: 'NORTE_PLUS' },
    });
    expect(bloqueio.status).toBe(200);
    const login = await pedir('/auth/login', {
      metodo: 'POST',
      corpo: { email: 'marcos@norte.example', senha: 'marcos-norte-demo' },
    });
    expect(login.status).toBe(401);
  });
});
