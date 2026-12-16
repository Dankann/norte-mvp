import {
  DIAS_PADRAO_COMPROMETIDO,
  calcularComprometido,
  calcularResumo,
  filtrarTransacoes,
  montarEnvelopeResposta,
  montarPrefixoChaveAlertaEnvelope,
  normalizarPaginacao,
  obterMes,
  ordenarAlertas,
  ordenarContas,
  ordenarPorNome,
  ordenarTransacoes,
  paginar,
  validarConsultaEnvelopes,
  validarConsultaTransacoes,
  validarDiasComprometido,
  validarMes,
  validarPaginacao,
  type AlertaResposta,
  type ConsultaTransacoes,
  type DetalheErro,
} from '@norte/domain';
import { HttpResponse, http } from 'msw';
import type { Demonstracao } from '../demonstracao';
import {
  lerEstadoFinanceiro,
  listarConexoesDoEspaco,
  listarContasDoEspaco,
  listarTransacoesDoEspaco,
  montarContaResposta,
  obterCategoria,
  type AlertaMemoria,
} from '../estado';
import {
  autenticarMembro,
  falhar,
  falharSeInvalido,
  lerCorpo,
  lerNumero,
  lerTexto,
  rotaApi,
  semConteudo,
  tratar,
} from '../http';
import { remover } from '../operacoes';

const MENSAGEM_LIMITE = 'O limite precisa ser um número inteiro de centavos.';
const MENSAGEM_CATEGORIA_NAO_ENCONTRADA = 'Categoria não encontrada.';

function responderAlerta(alerta: AlertaMemoria): AlertaResposta {
  const { id, tipo, chave, mensagem, lido, criadoEm } = alerta;
  return { id, tipo, chave, mensagem, lido, criadoEm };
}

function validarLimite(valor: unknown, detalhes: DetalheErro[]): number {
  if (typeof valor !== 'number' || !Number.isInteger(valor)) {
    detalhes.push({ campo: 'limiteCentavos', mensagem: MENSAGEM_LIMITE });
  } else if (valor <= 0) {
    detalhes.push({ campo: 'limiteCentavos', mensagem: 'O limite precisa ser positivo.' });
  }
  return valor as number;
}

/**
 * Leituras e escritas do dinheiro do espaço: catálogo, contas, resumo, comprometido, alertas,
 * transações e envelopes. Todo cálculo sai do domínio.
 */
export function handlersFinanceiros(demo: Demonstracao) {
  const lerEnvelope = (espacoId: string, id: unknown) =>
    demo.estado.envelopes.find(
      (envelope) => envelope.id === id && envelope.espacoId === espacoId,
    ) ?? falhar('NAO_ENCONTRADO');

  const responderEnvelope = (espacoId: string, envelopeId: string) => {
    const financeiro = lerEstadoFinanceiro(demo.estado, espacoId);
    const envelope =
      financeiro.envelopes.find((item) => item.id === envelopeId) ?? falhar('NAO_ENCONTRADO');
    return montarEnvelopeResposta(envelope, financeiro.transacoes);
  };

  return [
    http.get(
      rotaApi('/instituicoes'),
      tratar(({ request }) => {
        autenticarMembro(request, demo.estado);
        return HttpResponse.json(
          ordenarPorNome(demo.estado.instituicoes.filter((instituicao) => instituicao.ativa)),
        );
      }),
    ),

    http.get(
      rotaApi('/categorias'),
      tratar(({ request }) => {
        autenticarMembro(request, demo.estado);
        return HttpResponse.json(ordenarPorNome(demo.estado.categorias));
      }),
    ),

    http.get(
      rotaApi('/contas'),
      tratar(({ request }) => {
        const { espacoId } = autenticarMembro(request, demo.estado);
        return HttpResponse.json(
          ordenarContas(
            listarContasDoEspaco(demo.estado, espacoId).map((conta) =>
              montarContaResposta(demo.estado, conta),
            ),
          ),
        );
      }),
    ),

    http.get(
      rotaApi('/resumo'),
      tratar(({ request }) => {
        const { espacoId } = autenticarMembro(request, demo.estado);
        return HttpResponse.json(
          calcularResumo(
            lerEstadoFinanceiro(demo.estado, espacoId),
            listarConexoesDoEspaco(demo.estado, espacoId),
            demo.hoje(),
          ),
        );
      }),
    ),

    http.get(
      rotaApi('/comprometido'),
      tratar(({ request }) => {
        const { espacoId } = autenticarMembro(request, demo.estado);
        const dias = lerNumero(new URL(request.url), 'dias') ?? DIAS_PADRAO_COMPROMETIDO;
        falharSeInvalido(validarDiasComprometido(dias));
        return HttpResponse.json(
          calcularComprometido(lerEstadoFinanceiro(demo.estado, espacoId), demo.hoje(), dias),
        );
      }),
    ),

    http.get(
      rotaApi('/alertas'),
      tratar(({ request }) => {
        const { espacoId } = autenticarMembro(request, demo.estado);
        const url = new URL(request.url);
        const consulta = { pagina: lerNumero(url, 'pagina'), tamanho: lerNumero(url, 'tamanho') };
        falharSeInvalido(validarPaginacao(consulta));
        const alertas = demo.estado.alertas
          .filter((alerta) => alerta.espacoId === espacoId)
          .map(responderAlerta);
        return HttpResponse.json(paginar(ordenarAlertas(alertas), normalizarPaginacao(consulta)));
      }),
    ),

    http.patch(
      rotaApi('/alertas/:id'),
      tratar(async ({ request, params }) => {
        const { espacoId } = autenticarMembro(request, demo.estado);
        const { lido } = await lerCorpo(request);
        if (typeof lido !== 'boolean') {
          falharSeInvalido([{ campo: 'lido', mensagem: 'lido precisa ser verdadeiro ou falso.' }]);
        }
        const alerta =
          demo.estado.alertas.find(
            (item) => item.id === params['id'] && item.espacoId === espacoId,
          ) ?? falhar('NAO_ENCONTRADO');
        alerta.lido = lido as boolean;
        return HttpResponse.json(responderAlerta(alerta));
      }),
    ),

    http.get(
      rotaApi('/transacoes'),
      tratar(({ request }) => {
        const { espacoId } = autenticarMembro(request, demo.estado);
        const url = new URL(request.url);
        const consulta: ConsultaTransacoes = {
          conta: lerTexto(url, 'conta'),
          categoria: lerTexto(url, 'categoria'),
          de: lerTexto(url, 'de'),
          ate: lerTexto(url, 'ate'),
          q: lerTexto(url, 'q'),
          pagina: lerNumero(url, 'pagina'),
          tamanho: lerNumero(url, 'tamanho'),
        };
        falharSeInvalido(validarConsultaTransacoes(consulta));
        const transacoes = listarTransacoesDoEspaco(demo.estado, espacoId);
        return HttpResponse.json(
          paginar(
            ordenarTransacoes(filtrarTransacoes(transacoes, consulta)),
            normalizarPaginacao(consulta),
          ),
        );
      }),
    ),

    http.patch(
      rotaApi('/transacoes/:id'),
      tratar(async ({ request, params }) => {
        const { estado } = demo;
        const { espacoId } = autenticarMembro(request, estado);
        const { categoriaId } = await lerCorpo(request);
        if (typeof categoriaId !== 'string' || !categoriaId) {
          falharSeInvalido([{ campo: 'categoriaId', mensagem: 'Informe o id da categoria.' }]);
        }
        const contas = new Set(listarContasDoEspaco(estado, espacoId).map((conta) => conta.id));
        const transacao =
          estado.transacoes.find((item) => item.id === params['id'] && contas.has(item.contaId)) ??
          falhar('NAO_ENCONTRADO');
        const categoria =
          obterCategoria(estado, String(categoriaId)) ??
          falhar('NAO_ENCONTRADO', MENSAGEM_CATEGORIA_NAO_ENCONTRADA);
        transacao.categoriaId = categoria.id;
        transacao.categoriaManual = true;
        demo.recalcularAlertas(espacoId);
        return HttpResponse.json(
          listarTransacoesDoEspaco(estado, espacoId).find((item) => item.id === transacao.id),
        );
      }),
    ),

    http.get(
      rotaApi('/envelopes'),
      tratar(({ request }) => {
        const { espacoId } = autenticarMembro(request, demo.estado);
        const mes = lerTexto(new URL(request.url), 'mes');
        falharSeInvalido(validarConsultaEnvelopes({ mes }));
        const mesPedido = mes ?? obterMes(demo.hoje());
        const financeiro = lerEstadoFinanceiro(demo.estado, espacoId);
        return HttpResponse.json(
          financeiro.envelopes
            .filter((envelope) => envelope.mes === mesPedido)
            .map((envelope) => montarEnvelopeResposta(envelope, financeiro.transacoes)),
        );
      }),
    ),

    http.post(
      rotaApi('/envelopes'),
      tratar(async ({ request }) => {
        const { estado } = demo;
        const { espacoId } = autenticarMembro(request, estado);
        const corpo = await lerCorpo(request);
        const detalhes: DetalheErro[] = [];
        const { categoriaId, mes } = corpo;
        if (typeof categoriaId !== 'string' || !categoriaId) {
          detalhes.push({ campo: 'categoriaId', mensagem: 'Informe o id da categoria.' });
        }
        if (typeof mes !== 'string' || !validarMes(mes)) {
          detalhes.push({ campo: 'mes', mensagem: 'mes deve estar no formato AAAA-MM.' });
        }
        const limiteCentavos = validarLimite(corpo['limiteCentavos'], detalhes);
        falharSeInvalido(detalhes);

        const categoria =
          obterCategoria(estado, String(categoriaId)) ??
          falhar('NAO_ENCONTRADO', MENSAGEM_CATEGORIA_NAO_ENCONTRADA);
        const repetido = estado.envelopes.some(
          (envelope) =>
            envelope.espacoId === espacoId &&
            envelope.categoriaId === categoria.id &&
            envelope.mes === mes,
        );
        if (repetido) {
          falhar('CONFLITO', 'O espaço já tem um envelope desta categoria neste mês.');
        }
        const id = demo.gerarIdRegistro();
        estado.envelopes.push({
          id,
          espacoId,
          categoriaId: categoria.id,
          mes: String(mes),
          limiteCentavos,
        });
        demo.recalcularAlertas(espacoId);
        return HttpResponse.json(responderEnvelope(espacoId, id), { status: 201 });
      }),
    ),

    http.patch(
      rotaApi('/envelopes/:id'),
      tratar(async ({ request, params }) => {
        const { espacoId } = autenticarMembro(request, demo.estado);
        const detalhes: DetalheErro[] = [];
        const limiteCentavos = validarLimite((await lerCorpo(request))['limiteCentavos'], detalhes);
        falharSeInvalido(detalhes);
        const envelope = lerEnvelope(espacoId, params['id']);
        envelope.limiteCentavos = limiteCentavos;
        demo.recalcularAlertas(espacoId);
        return HttpResponse.json(responderEnvelope(espacoId, envelope.id));
      }),
    ),

    http.delete(
      rotaApi('/envelopes/:id'),
      tratar(({ request, params }) => {
        const { estado } = demo;
        const { espacoId } = autenticarMembro(request, estado);
        const envelope = lerEnvelope(espacoId, params['id']);
        const prefixo = montarPrefixoChaveAlertaEnvelope(envelope.id);
        remover(
          estado.alertas,
          (alerta) =>
            alerta.espacoId === espacoId &&
            alerta.tipo === 'ENVELOPE' &&
            alerta.chave.startsWith(prefixo),
        );
        remover(estado.envelopes, (item) => item.id === envelope.id);
        return semConteudo();
      }),
    ),
  ];
}
