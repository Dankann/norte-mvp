// @vitest-environment node
import type {
  AlertaResposta,
  ComprometidoResposta,
  ConexaoResposta,
  ContaResposta,
  EnvelopeResposta,
  EspacoResposta,
  ErroResposta,
  Paginado,
  RegistroAuditoriaResposta,
  ResumoResposta,
  TokenResposta,
  TransacaoResposta,
} from '@norte/domain';
import { CATEGORIA_IDS, INSTITUICAO_IDS, USUARIO_IDS, type ChaveUsuario } from '@norte/fixtures';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarServidorDeDemonstracao } from './testes/servidor';

const AGORA = new Date('2026-12-15T15:00:00.000Z');

let ambiente: ReturnType<typeof criarServidorDeDemonstracao>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: AGORA });
  ambiente = criarServidorDeDemonstracao();
  ambiente.servidor.listen({ onUnhandledFrame: 'error' });
});

afterEach(() => {
  ambiente.servidor.close();
  vi.useRealTimers();
});

const pedir = <T>(...args: Parameters<typeof ambiente.pedir>) => ambiente.pedir<T>(...args);

async function listarConexoes(como: ChaveUsuario) {
  return (await pedir<ConexaoResposta[]>('/conexoes', { como })).corpo;
}

async function listarAlertas(como: ChaveUsuario) {
  return (await pedir<Paginado<AlertaResposta>>('/alertas', { como })).corpo;
}

describe('valores de cada persona com hoje fixo', () => {
  it.each([
    {
      persona: 'camila' as const,
      consolidado: 3625000,
      comprometido: 170150,
      livre: 124850,
      envelope: [73600, 92],
      alertas: 3,
    },
    {
      persona: 'rodrigo' as const,
      consolidado: 1087000,
      comprometido: 163520,
      livre: 423480,
      envelope: [131460, 109],
      alertas: 4,
    },
    {
      persona: 'leticia' as const,
      consolidado: 1087000,
      comprometido: 163520,
      livre: 423480,
      envelope: [131460, 109],
      alertas: 4,
    },
    {
      persona: 'marcos' as const,
      consolidado: 143030,
      comprometido: 200010,
      livre: -56980,
      envelope: null,
      alertas: 1,
    },
  ])(
    '$persona: resumo, comprometido, envelopes e alertas da carga',
    async ({ persona, consolidado, comprometido, livre, envelope, alertas }) => {
      const resumo = (await pedir<ResumoResposta>('/resumo', { como: persona })).corpo;
      expect(resumo.saldoConsolidadoCentavos).toBe(consolidado);
      expect(resumo.comprometido30Centavos).toBe(comprometido);
      expect(resumo.livreParaGastarCentavos).toBe(livre);
      expect(resumo.conexoesDesatualizadas).toBe(0);

      const detalhado = (await pedir<ComprometidoResposta>('/comprometido', { como: persona }))
        .corpo;
      expect(detalhado).toMatchObject({ dias: 30, totalCentavos: comprometido });

      const envelopes = (await pedir<EnvelopeResposta[]>('/envelopes', { como: persona })).corpo;
      expect(envelopes.map((item) => [item.consumoCentavos, item.percentual])).toEqual(
        envelope ? [envelope] : [],
      );
      expect((await listarAlertas(persona)).total).toBe(alertas);
    },
  );

  it('Camila: as quebras por instituição e tipo e os itens do comprometido', async () => {
    const resumo = (await pedir<ResumoResposta>('/resumo', { como: 'camila' })).corpo;
    expect(resumo.porInstituicao.map((item) => item.saldoCentavos)).toEqual([
      1030000, 65000, 2530000,
    ]);
    expect(resumo.porTipo).toEqual([
      { tipo: 'CORRENTE', saldoCentavos: 295000 },
      { tipo: 'POUPANCA', saldoCentavos: 800000 },
      { tipo: 'INVESTIMENTO', saldoCentavos: 2530000 },
    ]);
    const comprometido = (await pedir<ComprometidoResposta>('/comprometido', { como: 'camila' }))
      .corpo;
    expect(comprometido.faturas.map((item) => item.valorCentavos)).toEqual([96000]);
    expect(comprometido.parcelas.map((item) => item.valorCentavos).sort()).toEqual([18990, 35000]);
    expect(comprometido.recorrencias.map((item) => item.valorCentavos)).toEqual([
      3990, 2190, 12990, 990,
    ]);
  });
});

describe('regras de conexão', () => {
  it('R2: a terceira conexão do Marcos responde 403 LIMITE_PLANO', async () => {
    const resposta = await pedir<ErroResposta>('/conexoes', {
      metodo: 'POST',
      como: 'marcos',
      corpo: { instituicaoId: INSTITUICAO_IDS.timbira, escopos: ['CONTAS'], prazoMeses: 12 },
    });
    expect(resposta.status).toBe(403);
    expect(resposta.corpo.codigo).toBe('LIMITE_PLANO');
    expect(resposta.corpo.mensagem).toContain('Norte+');
  });

  it('R4: Rodrigo não revoga nem renova a conexão que a Letícia consentiu', async () => {
    const daLeticia = (await listarConexoes('rodrigo')).find(
      (conexao) => conexao.usuarioId === USUARIO_IDS.leticia,
    );
    const revogar = await pedir<ErroResposta>(`/conexoes/${daLeticia?.id}`, {
      metodo: 'DELETE',
      como: 'rodrigo',
    });
    expect(revogar.status).toBe(403);
    expect(revogar.corpo.codigo).toBe('SEM_PERMISSAO');
    const renovar = await pedir<ErroResposta>(`/conexoes/${daLeticia?.id}/renovar`, {
      metodo: 'POST',
      como: 'rodrigo',
      corpo: { prazoMeses: 6 },
    });
    expect(renovar.status).toBe(403);
  });

  it('R5: a revogação tira as contas, mantém a conexão REVOGADA e apaga os alertas da fatura', async () => {
    const solario = (await listarConexoes('camila')).find(
      (conexao) => conexao.instituicao === 'Banco Solário',
    );
    const antes = await listarAlertas('camila');
    const daFaturaSolario = (alerta: AlertaResposta) =>
      alerta.tipo === 'FATURA' && alerta.mensagem.includes('Cartão Solário');
    expect(antes.itens.some(daFaturaSolario)).toBe(true);

    const resposta = await pedir(`/conexoes/${solario?.id}`, { metodo: 'DELETE', como: 'camila' });
    expect(resposta.status).toBe(204);
    expect(resposta.texto).toBe('');

    const contas = (await pedir<ContaResposta[]>('/contas', { como: 'camila' })).corpo;
    expect(contas.some((conta) => conta.conexaoId === solario?.id)).toBe(false);
    const revogada = (await listarConexoes('camila')).find((item) => item.id === solario?.id);
    expect(revogada?.status).toBe('REVOGADA');
    const depois = await listarAlertas('camila');
    expect(depois.itens.some(daFaturaSolario)).toBe(false);

    const auditoria = (
      await pedir<Paginado<RegistroAuditoriaResposta>>('/privacidade/auditoria', { como: 'camila' })
    ).corpo;
    expect(auditoria.itens[0]).toMatchObject({
      acao: 'CONEXAO_REVOGADA',
      detalhe: 'Banco Solário',
    });
  });

  it('sincronizar duas vezes não duplica transações e grava a auditoria', async () => {
    const [conexao] = await listarConexoes('camila');
    const contar = async () =>
      (await pedir<Paginado<TransacaoResposta>>('/transacoes', { como: 'camila' })).corpo.total;
    const antes = await contar();
    const primeira = await pedir<ConexaoResposta>(`/conexoes/${conexao?.id}/sincronizar`, {
      metodo: 'POST',
      como: 'camila',
    });
    expect(primeira.status).toBe(200);
    const depoisDaPrimeira = await contar();
    await pedir(`/conexoes/${conexao?.id}/sincronizar`, { metodo: 'POST', como: 'camila' });
    expect(await contar()).toBe(depoisDaPrimeira);
    expect(depoisDaPrimeira).toBe(antes);
  });

  it('a sincronização depois de alguns dias importa só as transações novas', async () => {
    const [conexao] = await listarConexoes('camila');
    const contar = async () =>
      (await pedir<Paginado<TransacaoResposta>>('/transacoes', { como: 'camila' })).corpo.total;
    const antes = await contar();
    vi.setSystemTime(new Date('2026-12-25T15:00:00.000Z'));
    await pedir(`/conexoes/${conexao?.id}/sincronizar`, { metodo: 'POST', como: 'camila' });
    const depois = await contar();
    await pedir(`/conexoes/${conexao?.id}/sincronizar`, { metodo: 'POST', como: 'camila' });
    expect(await contar()).toBe(depois);
    expect(depois).toBeGreaterThanOrEqual(antes);
  });

  it('R6: a conexão vencida passa a EXPIRADA na leitura da lista e não sincroniza', async () => {
    vi.setSystemTime(new Date('2026-12-21T15:00:00.000Z'));
    const trocado = (await listarConexoes('marcos')).find(
      (conexao) => conexao.instituicao === 'Carteira Trocado',
    );
    expect(trocado?.status).toBe('EXPIRADA');
    const resumo = (await pedir<ResumoResposta>('/resumo', { como: 'marcos' })).corpo;
    expect(resumo.conexoesDesatualizadas).toBe(1);
    const sincronizar = await pedir<ErroResposta>(`/conexoes/${trocado?.id}/sincronizar`, {
      metodo: 'POST',
      como: 'marcos',
    });
    expect(sincronizar.status).toBe(409);
    const renovar = await pedir<ConexaoResposta>(`/conexoes/${trocado?.id}/renovar`, {
      metodo: 'POST',
      como: 'marcos',
      corpo: { prazoMeses: 6 },
    });
    expect(renovar.status).toBe(200);
    expect(renovar.corpo.status).toBe('ATIVA');
    expect(renovar.corpo.expiraEm).toBe('2027-06-21T15:00:00.000Z');
  });
});

describe('fluxo da etapa 7: Camila conecta a Carteira Trocado', () => {
  it('o painel ganha o saldo da carga padrão no consolidado e no livre para gastar', async () => {
    const antes = (await pedir<ResumoResposta>('/resumo', { como: 'camila' })).corpo;
    const conectar = await pedir<ConexaoResposta>('/conexoes', {
      metodo: 'POST',
      como: 'camila',
      corpo: { instituicaoId: INSTITUICAO_IDS.trocado, escopos: ['CONTAS'], prazoMeses: 12 },
    });
    expect(conectar.status).toBe(201);
    expect(conectar.corpo).toMatchObject({
      instituicao: 'Carteira Trocado',
      status: 'ATIVA',
      escopos: ['CONTAS'],
      usuario: 'Camila Duarte',
      consentidoEm: AGORA.toISOString(),
      expiraEm: '2027-12-15T15:00:00.000Z',
    });

    const contas = (await pedir<ContaResposta[]>('/contas', { como: 'camila' })).corpo;
    const saldoTrocado = contas
      .filter((conta) => conta.conexaoId === conectar.corpo.id && conta.tipo === 'CORRENTE')
      .reduce((soma, conta) => soma + conta.saldoCentavos, 0);
    expect(saldoTrocado).toBeGreaterThan(0);

    const depois = (await pedir<ResumoResposta>('/resumo', { como: 'camila' })).corpo;
    expect(depois.saldoConsolidadoCentavos).toBe(antes.saldoConsolidadoCentavos + saldoTrocado);
    expect(depois.livreParaGastarCentavos).toBe(antes.livreParaGastarCentavos + saldoTrocado);
    expect(depois.porInstituicao.map((item) => item.nome)).toContain('Carteira Trocado');

    const repetida = await pedir<ErroResposta>('/conexoes', {
      metodo: 'POST',
      como: 'camila',
      corpo: { instituicaoId: INSTITUICAO_IDS.trocado, escopos: ['CONTAS'], prazoMeses: 12 },
    });
    expect(repetida.status).toBe(409);
  });
});

describe('alertas e reclassificação', () => {
  it('reclassificar uma saída do mês para Alimentação recalcula e cria o alerta de 100%', async () => {
    const consulta = '/transacoes?de=2026-12-01&ate=2026-12-15&tamanho=100';
    const doMes = (await pedir<Paginado<TransacaoResposta>>(consulta, { como: 'camila' })).corpo;
    const candidata = doMes.itens.find(
      (transacao) =>
        transacao.tipo === 'SAIDA' &&
        transacao.categoriaId !== CATEGORIA_IDS.alimentacao &&
        transacao.valorCentavos >= 6400,
    );
    expect(candidata).toBeDefined();

    const resposta = await pedir<TransacaoResposta>(`/transacoes/${candidata?.id}`, {
      metodo: 'PATCH',
      como: 'camila',
      corpo: { categoriaId: CATEGORIA_IDS.alimentacao },
    });
    expect(resposta.status).toBe(200);
    expect(resposta.corpo).toMatchObject({ categoria: 'Alimentação', categoriaManual: true });

    const alertas = await listarAlertas('camila');
    expect(alertas.total).toBe(4);
    expect(alertas.itens.some((alerta) => alerta.chave.endsWith(':100'))).toBe(true);
  });

  it('marcar como lido sobrevive ao recálculo, que só atualiza a mensagem', async () => {
    const [alerta] = (await listarAlertas('camila')).itens;
    await pedir(`/alertas/${alerta?.id}`, {
      metodo: 'PATCH',
      como: 'camila',
      corpo: { lido: true },
    });
    const [conexao] = await listarConexoes('camila');
    await pedir(`/conexoes/${conexao?.id}/sincronizar`, { metodo: 'POST', como: 'camila' });
    const depois = (await listarAlertas('camila')).itens.find((item) => item.id === alerta?.id);
    expect(depois?.lido).toBe(true);
    expect((await listarAlertas('camila')).total).toBe(3);
  });
});

describe('espaço, convite e exclusão de conta em memória', () => {
  it('convite da Camila aceito por quem não tem conta, que depois entra pelo login', async () => {
    const convite = await pedir<{ token: string; status: string }>('/espaco/convites', {
      metodo: 'POST',
      como: 'camila',
      corpo: { email: 'Beatriz@norte.example' },
    });
    expect(convite.status).toBe(201);
    expect(convite.corpo.status).toBe('PENDENTE');

    const aceite = await pedir<TokenResposta>(`/convites/${convite.corpo.token}/aceitar`, {
      metodo: 'POST',
      corpo: { nome: 'Beatriz Souza', senha: 'beatriz-123' },
    });
    expect(aceite.status).toBe(200);

    const login = await pedir<TokenResposta>('/auth/login', {
      metodo: 'POST',
      corpo: { email: 'beatriz@norte.example', senha: 'beatriz-123' },
    });
    expect(login.corpo.token).toBe(aceite.corpo.token);
    const espaco = (await pedir<EspacoResposta>('/espaco', { como: login.corpo })).corpo;
    expect(espaco.membros.map((membro) => [membro.nome, membro.papel])).toEqual([
      ['Camila Duarte', 'TITULAR'],
      ['Beatriz Souza', 'SEGUNDO_TITULAR'],
    ]);
    expect(espaco.convites[0]?.status).toBe('ACEITO');

    const deNovo = await pedir<ErroResposta>(`/convites/${convite.corpo.token}/aceitar`, {
      metodo: 'POST',
      corpo: { nome: 'Outra', senha: 'outra-senha' },
    });
    expect(deNovo.status).toBe(409);
  });

  it('R3: o Marcos (Free) não convida e a Letícia (segundo titular) também não', async () => {
    const marcos = await pedir<ErroResposta>('/espaco/convites', {
      metodo: 'POST',
      como: 'marcos',
      corpo: { email: 'alguem@norte.example' },
    });
    expect([marcos.status, marcos.corpo.codigo]).toEqual([403, 'LIMITE_PLANO']);
    const leticia = await pedir<ErroResposta>('/espaco/convites', {
      metodo: 'POST',
      como: 'leticia',
      corpo: { email: 'alguem@norte.example' },
    });
    expect([leticia.status, leticia.corpo.codigo]).toEqual([403, 'SEM_PERMISSAO']);
  });

  it('remoção do segundo titular revoga as conexões dele e cria o espaço Free novo', async () => {
    const resposta = await pedir(`/espaco/membros/${USUARIO_IDS.leticia}`, {
      metodo: 'DELETE',
      como: 'rodrigo',
    });
    expect(resposta.status).toBe(204);
    const conexoes = await listarConexoes('rodrigo');
    expect(
      conexoes.filter((conexao) => conexao.usuarioId === USUARIO_IDS.leticia).map((c) => c.status),
    ).toEqual(['REVOGADA', 'REVOGADA']);
    const espacoDela = (await pedir<EspacoResposta>('/espaco', { como: 'leticia' })).corpo;
    expect(espacoDela).toMatchObject({ nome: 'Espaço de Letícia', plano: 'FREE' });
  });

  it('R15: a Letícia exclui a conta; as conexões dela saem por inteiro e o login dela falha', async () => {
    const resposta = await pedir('/me', { metodo: 'DELETE', como: 'leticia' });
    expect(resposta.status).toBe(204);

    const conexoes = await listarConexoes('rodrigo');
    expect(conexoes.map((conexao) => conexao.instituicao)).toEqual(['Banco Timbira']);
    const resumo = (await pedir<ResumoResposta>('/resumo', { como: 'rodrigo' })).corpo;
    expect(resumo.saldoConsolidadoCentavos).toBe(310000);
    const auditoria = (
      await pedir<Paginado<RegistroAuditoriaResposta>>('/privacidade/auditoria', {
        como: 'rodrigo',
      })
    ).corpo;
    expect(auditoria.itens[0]).toMatchObject({
      acao: 'CONTA_EXCLUIDA',
      usuarioId: null,
      detalhe: 'Letícia Pires',
    });
    const login = await pedir('/auth/login', {
      metodo: 'POST',
      corpo: { email: 'leticia@norte.example', senha: 'leticia-norte-demo' },
    });
    expect(login.status).toBe(401);
    expect((await pedir('/me', { como: 'leticia' })).status).toBe(401);
  });

  it('o titular único que exclui a conta leva o espaço junto', async () => {
    expect((await pedir('/me', { metodo: 'DELETE', como: 'marcos' })).status).toBe(204);
    expect(ambiente.demo.estado.espacos.map((espaco) => espaco.nome)).not.toContain(
      'Espaço de Marcos',
    );
  });
});

describe('acesso e isolamento', () => {
  it('R1: recurso de outro espaço responde 404', async () => {
    const [alertaDoRodrigo] = (await listarAlertas('rodrigo')).itens;
    const [conexaoDoRodrigo] = await listarConexoes('rodrigo');
    const alerta = await pedir<ErroResposta>(`/alertas/${alertaDoRodrigo?.id}`, {
      metodo: 'PATCH',
      como: 'camila',
      corpo: { lido: true },
    });
    expect([alerta.status, alerta.corpo.codigo]).toEqual([404, 'NAO_ENCONTRADO']);
    const revogar = await pedir(`/conexoes/${conexaoDoRodrigo?.id}`, {
      metodo: 'DELETE',
      como: 'camila',
    });
    expect(revogar.status).toBe(404);
  });

  it('o administrador recebe 403 em rota financeira e o usuário comum em /admin', async () => {
    const resumo = await pedir<ErroResposta>('/resumo', { como: 'admin' });
    expect([resumo.status, resumo.corpo.codigo]).toEqual([403, 'SEM_PERMISSAO']);
    expect((await pedir('/me', { metodo: 'DELETE', como: 'admin' })).status).toBe(403);
    expect((await pedir('/admin/metricas', { como: 'camila' })).status).toBe(403);
    expect((await pedir('/admin/metricas', { como: 'admin' })).status).toBe(200);
  });

  it('sem token, com token inválido ou de usuário bloqueado responde 401', async () => {
    expect((await pedir('/resumo')).status).toBe(401);
    expect((await pedir('/resumo', { como: { token: 'qualquer' } })).status).toBe(401);
    await pedir(`/admin/usuarios/${USUARIO_IDS.marcos}`, {
      metodo: 'PATCH',
      como: 'admin',
      corpo: { status: 'BLOQUEADO' },
    });
    const bloqueado = await pedir<ErroResposta>('/resumo', { como: 'marcos' });
    expect([bloqueado.status, bloqueado.corpo.codigo]).toEqual([401, 'NAO_AUTENTICADO']);
  });

  it('rota inexistente da API responde 404 sem sair para a rede', async () => {
    const resposta = await pedir<ErroResposta>('/nao-existe', { como: 'camila' });
    expect(resposta.status).toBe(404);
    expect(resposta.corpo).toEqual({
      codigo: 'NAO_ENCONTRADO',
      mensagem: 'Recurso não encontrado.',
      detalhes: [],
    });
  });
});

describe('reinício da demonstração', () => {
  it('volta à carga inicial e o token continua valendo', async () => {
    await pedir('/conexoes', {
      metodo: 'POST',
      como: 'camila',
      corpo: { instituicaoId: INSTITUICAO_IDS.trocado, escopos: ['CONTAS'], prazoMeses: 12 },
    });
    expect((await listarConexoes('camila')).length).toBe(4);
    ambiente.demo.reiniciar();
    expect((await listarConexoes('camila')).length).toBe(3);
    const resumo = (await pedir<ResumoResposta>('/resumo', { como: 'camila' })).corpo;
    expect(resumo.saldoConsolidadoCentavos).toBe(3625000);
    expect((await listarAlertas('camila')).total).toBe(3);
  });
});

describe('exportação', () => {
  it('CSV com uma transação por linha e JSON com contas, transações, envelopes e consentimentos', async () => {
    const csv = await pedir<string>('/privacidade/exportacao?formato=csv', { como: 'camila' });
    expect(csv.status).toBe(200);
    expect(csv.tipo).toContain('text/csv');
    expect(csv.texto.split('\r\n')[0]).toBe(
      'data,descricao,tipo,valor,categoria,conta,instituicao',
    );

    const json = await pedir<Record<string, unknown[]>>('/privacidade/exportacao?formato=json', {
      como: 'camila',
    });
    expect(Object.keys(json.corpo).sort()).toEqual([
      'consentimentos',
      'contas',
      'envelopes',
      'transacoes',
    ]);
    const invalido = await pedir('/privacidade/exportacao?formato=pdf', { como: 'camila' });
    expect(invalido.status).toBe(400);
  });
});
