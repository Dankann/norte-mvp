import {
  FORMATOS_EXPORTACAO,
  TIPO_CONTEUDO_CSV,
  gerarCsvTransacoes,
  normalizarPaginacao,
  ordenarAuditoria,
  ordenarConexoes,
  ordenarContas,
  ordenarTransacoes,
  paginar,
  validarPaginacao,
  type ExportacaoResposta,
  type FormatoExportacao,
  type RegistroAuditoriaResposta,
} from '@norte/domain';
import { HttpResponse, http } from 'msw';
import type { Demonstracao } from '../demonstracao';
import {
  lerEstadoFinanceiro,
  listarConexoesDoEspaco,
  listarContasDoEspaco,
  listarTransacoesDoEspaco,
  montarConexaoResposta,
  montarContaResposta,
  obterUsuario,
  registrarAuditoria,
} from '../estado';
import { autenticarMembro, falharSeInvalido, lerNumero, rotaApi, tratar } from '../http';

/** Trilha de auditoria (R12) e exportação em JSON ou CSV, que grava `DADOS_EXPORTADOS`. */
export function handlersDePrivacidade(demo: Demonstracao) {
  return [
    http.get(
      rotaApi('/privacidade/auditoria'),
      tratar(({ request }) => {
        const { estado } = demo;
        const { espacoId } = autenticarMembro(request, estado);
        const url = new URL(request.url);
        const consulta = { pagina: lerNumero(url, 'pagina'), tamanho: lerNumero(url, 'tamanho') };
        falharSeInvalido(validarPaginacao(consulta));
        const registros = estado.auditoria
          .filter((registro) => registro.espacoId === espacoId)
          .map((registro): RegistroAuditoriaResposta => ({
            ...registro,
            usuario: registro.usuarioId
              ? (obterUsuario(estado, registro.usuarioId)?.nome ?? null)
              : null,
          }));
        return HttpResponse.json(
          paginar(ordenarAuditoria(registros), normalizarPaginacao(consulta)),
        );
      }),
    ),

    http.get(
      rotaApi('/privacidade/exportacao'),
      tratar(({ request }) => {
        const { estado } = demo;
        const { espacoId, usuarioId } = autenticarMembro(request, estado);
        const formato = new URL(request.url).searchParams.get('formato');
        if (!(FORMATOS_EXPORTACAO as readonly (string | null)[]).includes(formato)) {
          falharSeInvalido([{ campo: 'formato', mensagem: 'formato precisa ser json ou csv.' }]);
        }
        const transacoes = ordenarTransacoes(listarTransacoesDoEspaco(estado, espacoId));
        const registrar = () =>
          registrarAuditoria(
            estado,
            {
              espacoId,
              usuarioId,
              acao: 'DADOS_EXPORTADOS',
              detalhe: (formato as FormatoExportacao).toUpperCase(),
            },
            demo.agora(),
            demo.gerarIdRegistro,
          );

        if (formato === 'csv') {
          const csv = gerarCsvTransacoes(transacoes);
          registrar();
          return new HttpResponse(csv, { headers: { 'Content-Type': TIPO_CONTEUDO_CSV } });
        }
        const exportacao: ExportacaoResposta = {
          contas: ordenarContas(
            listarContasDoEspaco(estado, espacoId).map((conta) =>
              montarContaResposta(estado, conta),
            ),
          ),
          transacoes,
          envelopes: lerEstadoFinanceiro(estado, espacoId).envelopes,
          consentimentos: ordenarConexoes(
            listarConexoesDoEspaco(estado, espacoId).map((conexao) =>
              montarConexaoResposta(estado, conexao),
            ),
          ),
        };
        registrar();
        return HttpResponse.json(exportacao);
      }),
    ),
  ];
}
