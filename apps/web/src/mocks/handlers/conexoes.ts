import {
  avaliarNovaConexao,
  avaliarRenovacao,
  avaliarRevogacao,
  avaliarSincronizacao,
  calcularExpiracaoConexao,
  converterInstanteEmData,
  normalizarEscopos,
  ordenarConexoes,
  validarEscopos,
  validarPrazoMeses,
  type DetalheErro,
  type Escopo,
  type Plano,
  type PrazoMeses,
} from '@norte/domain';
import {
  montarDadosDaConexao,
  montarTransacoesDaSincronizacao,
  obterCargaDaInstituicao,
  type ConexaoDemonstracao,
} from '@norte/fixtures';
import { HttpResponse, http } from 'msw';
import type { Demonstracao } from '../demonstracao';
import {
  listarConexoesDoEspaco,
  montarConexaoResposta,
  obterInstituicao,
  registrarAuditoria,
} from '../estado';
import {
  autenticarMembro,
  falhar,
  falharSeInvalido,
  falharSeRecusado,
  lerCorpo,
  rotaApi,
  semConteudo,
  tratar,
} from '../http';
import { marcarConexoesVencidas, revogarConexao } from '../operacoes';

const MENSAGEM_PRAZO = 'O prazo precisa ser 3, 6 ou 12 meses.';

function lerPrazo(valor: unknown, detalhes: DetalheErro[]): PrazoMeses {
  if (typeof valor !== 'number' || !validarPrazoMeses(valor)) {
    detalhes.push({ campo: 'prazoMeses', mensagem: MENSAGEM_PRAZO });
  }
  return valor as PrazoMeses;
}

function obterPlano(demo: Demonstracao, espacoId: string): Plano {
  return (
    demo.estado.espacos.find((espaco) => espaco.id === espacoId)?.plano ?? falhar('NAO_ENCONTRADO')
  );
}

/** Conexão do espaço; a de outro espaço responde 404 (R1). */
function obterConexao(demo: Demonstracao, espacoId: string, id: unknown): ConexaoDemonstracao {
  return (
    demo.estado.conexoes.find((conexao) => conexao.id === id && conexao.espacoId === espacoId) ??
    falhar('NAO_ENCONTRADO')
  );
}

/** `GET`, `POST /conexoes`, sincronizar, renovar e revogar, com o recálculo de alertas depois. */
export function handlersDeConexoes(demo: Demonstracao) {
  const responder = (conexao: ConexaoDemonstracao, status = 200) =>
    HttpResponse.json(montarConexaoResposta(demo.estado, conexao), { status });

  return [
    http.get(
      rotaApi('/conexoes'),
      tratar(({ request }) => {
        const { espacoId } = autenticarMembro(request, demo.estado);
        marcarConexoesVencidas(demo, espacoId);
        return HttpResponse.json(
          ordenarConexoes(
            listarConexoesDoEspaco(demo.estado, espacoId).map((conexao) =>
              montarConexaoResposta(demo.estado, conexao),
            ),
          ),
        );
      }),
    ),

    http.post(
      rotaApi('/conexoes'),
      tratar(async ({ request }) => {
        const { estado } = demo;
        const { espacoId, usuarioId } = autenticarMembro(request, estado);
        const corpo = await lerCorpo(request);
        const detalhes: DetalheErro[] = [];
        const instituicaoId = corpo['instituicaoId'];
        if (typeof instituicaoId !== 'string' || !instituicaoId) {
          detalhes.push({ campo: 'instituicaoId', mensagem: 'Informe o id da instituição.' });
        }
        const escopos = Array.isArray(corpo['escopos']) ? corpo['escopos'] : [];
        detalhes.push(...validarEscopos(escopos.map(String)));
        const prazoMeses = lerPrazo(corpo['prazoMeses'], detalhes);
        falharSeInvalido(detalhes);

        const instituicao =
          obterInstituicao(estado, String(instituicaoId)) ?? falhar('NAO_ENCONTRADO');
        falharSeRecusado(
          avaliarNovaConexao({
            plano: obterPlano(demo, espacoId),
            instituicaoId: instituicao.id,
            instituicaoAtiva: instituicao.ativa,
            conexoes: listarConexoesDoEspaco(estado, espacoId),
          }),
        );

        const agora = demo.agora();
        const conexaoId = demo.gerarId();
        const escoposNormalizados = normalizarEscopos(escopos as Escopo[]);
        const dados = montarDadosDaConexao({
          conexaoId,
          espacoId,
          carga: obterCargaDaInstituicao({
            instituicaoId: instituicao.id,
            espacoId,
            escopos: escoposNormalizados,
            referencia: demo.hoje(),
          }),
          regras: estado.regras,
          gerarId: demo.gerarId,
        });
        const consentidoEm = agora.toISOString();
        const conexao: ConexaoDemonstracao = {
          id: conexaoId,
          espacoId,
          usuarioId,
          instituicaoId: instituicao.id,
          escopos: escoposNormalizados,
          status: 'ATIVA',
          consentidoEm,
          expiraEm: calcularExpiracaoConexao(agora, prazoMeses),
          ultimaSincEm: consentidoEm,
        };
        estado.conexoes.push(conexao);
        estado.contas.push(...dados.contas);
        estado.faturas.push(...dados.faturas);
        estado.transacoes.push(...dados.transacoes);
        estado.recorrencias.push(...dados.recorrencias);
        registrarAuditoria(
          estado,
          { espacoId, usuarioId, acao: 'CONEXAO_CRIADA', detalhe: instituicao.nome },
          agora,
          demo.gerarIdRegistro,
        );
        demo.recalcularAlertas(espacoId);
        return responder(conexao, 201);
      }),
    ),

    http.post(
      rotaApi('/conexoes/:id/sincronizar'),
      tratar(({ request, params }) => {
        const { estado } = demo;
        const { espacoId, usuarioId } = autenticarMembro(request, estado);
        marcarConexoesVencidas(demo, espacoId);
        const conexao = obterConexao(demo, espacoId, params['id']);
        falharSeRecusado(avaliarSincronizacao(conexao));

        const agora = demo.agora();
        const contas = estado.contas.filter((conta) => conta.conexaoId === conexao.id);
        const contaIds = new Set(contas.map((conta) => conta.id));
        const novas = montarTransacoesDaSincronizacao({
          carga: obterCargaDaInstituicao({
            instituicaoId: conexao.instituicaoId,
            espacoId,
            escopos: conexao.escopos,
            referencia: converterInstanteEmData(conexao.consentidoEm),
            hoje: demo.hoje(),
          }),
          contas,
          faturas: estado.faturas.filter((fatura) => contaIds.has(fatura.contaId)),
          existentes: estado.transacoes.filter((transacao) => contaIds.has(transacao.contaId)),
          regras: estado.regras,
          gerarId: demo.gerarId,
        });
        estado.transacoes.push(...novas);
        conexao.ultimaSincEm = agora.toISOString();
        registrarAuditoria(
          estado,
          {
            espacoId,
            usuarioId,
            acao: 'CONEXAO_SINCRONIZADA',
            detalhe: obterInstituicao(estado, conexao.instituicaoId)?.nome ?? null,
          },
          agora,
          demo.gerarIdRegistro,
        );
        demo.recalcularAlertas(espacoId);
        return responder(conexao);
      }),
    ),

    http.post(
      rotaApi('/conexoes/:id/renovar'),
      tratar(async ({ request, params }) => {
        const { estado } = demo;
        const { espacoId, usuarioId } = autenticarMembro(request, estado);
        const detalhes: DetalheErro[] = [];
        const prazoMeses = lerPrazo((await lerCorpo(request))['prazoMeses'], detalhes);
        falharSeInvalido(detalhes);
        const conexao = obterConexao(demo, espacoId, params['id']);
        falharSeRecusado(
          avaliarRenovacao({
            conexao,
            solicitanteId: usuarioId,
            plano: obterPlano(demo, espacoId),
            conexoes: listarConexoesDoEspaco(estado, espacoId),
          }),
        );

        const agora = demo.agora();
        conexao.status = 'ATIVA';
        conexao.expiraEm = calcularExpiracaoConexao(agora, prazoMeses);
        registrarAuditoria(
          estado,
          {
            espacoId,
            usuarioId,
            acao: 'CONEXAO_RENOVADA',
            detalhe: obterInstituicao(estado, conexao.instituicaoId)?.nome ?? null,
          },
          agora,
          demo.gerarIdRegistro,
        );
        demo.recalcularAlertas(espacoId);
        return responder(conexao);
      }),
    ),

    http.delete(
      rotaApi('/conexoes/:id'),
      tratar(({ request, params }) => {
        const { espacoId, usuarioId } = autenticarMembro(request, demo.estado);
        const conexao = obterConexao(demo, espacoId, params['id']);
        falharSeRecusado(avaliarRevogacao({ conexao, solicitanteId: usuarioId }));
        revogarConexao(demo, conexao, usuarioId);
        demo.recalcularAlertas(espacoId);
        return semConteudo();
      }),
    ),
  ];
}
