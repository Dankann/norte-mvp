// Escritas que mais de um recurso faz, na ordem dos services da API (ADR-13).
import {
  listarChavesAlertaDasFaturas,
  verificarConexaoVencida,
  verificarConviteExpirado,
} from '@norte/domain';
import type { ConexaoDemonstracao } from '@norte/fixtures';
import type { Demonstracao } from './demonstracao';
import { obterInstituicao, registrarAuditoria, type EstadoMemoria } from './estado';

export function remover<T>(linhas: T[], sair: (linha: T) => boolean): void {
  linhas.splice(0, linhas.length, ...linhas.filter((linha) => !sair(linha)));
}

/** R6: grava como `EXPIRADA` as conexões `ATIVA` vencidas do espaço. */
export function marcarConexoesVencidas(demo: Demonstracao, espacoId: string): void {
  const agora = demo.agora();
  for (const conexao of demo.estado.conexoes) {
    if (conexao.espacoId === espacoId && verificarConexaoVencida(conexao, agora)) {
      conexao.status = 'EXPIRADA';
    }
  }
}

/** R3: grava como `EXPIRADO` os convites `PENDENTE` vencidos do espaço. */
export function marcarConvitesVencidos(demo: Demonstracao, espacoId: string): void {
  const agora = demo.agora();
  for (const convite of demo.estado.convites) {
    if (convite.espacoId === espacoId && verificarConviteExpirado(convite, agora)) {
      convite.status = 'EXPIRADO';
    }
  }
}

/**
 * Passos 2 e 3 da R5: as contas da conexão com as transações, as recorrências e as faturas delas,
 * e os alertas `FATURA` e `VENCIMENTO` das faturas que saíram.
 */
function apagarDadosDaConexao(estado: EstadoMemoria, espacoId: string, conexaoId: string): void {
  const contaIds = new Set(
    estado.contas.filter((conta) => conta.conexaoId === conexaoId).map((conta) => conta.id),
  );
  const faturaIds = estado.faturas
    .filter((fatura) => contaIds.has(fatura.contaId))
    .map((fatura) => fatura.id);
  remover(estado.transacoes, (transacao) => contaIds.has(transacao.contaId));
  remover(estado.recorrencias, (recorrencia) => contaIds.has(recorrencia.contaId));
  remover(estado.faturas, (fatura) => contaIds.has(fatura.contaId));
  remover(estado.contas, (conta) => contaIds.has(conta.id));
  const chaves = new Set(listarChavesAlertaDasFaturas(faturaIds));
  remover(estado.alertas, (alerta) => alerta.espacoId === espacoId && chaves.has(alerta.chave));
}

/** R5 sem o recálculo, que fica com quem chama: a conexão fica `REVOGADA` e o histórico continua. */
export function revogarConexao(
  demo: Demonstracao,
  conexao: ConexaoDemonstracao,
  autorId: string,
): void {
  const { estado } = demo;
  conexao.status = 'REVOGADA';
  apagarDadosDaConexao(estado, conexao.espacoId, conexao.id);
  registrarAuditoria(
    estado,
    {
      espacoId: conexao.espacoId,
      usuarioId: autorId,
      acao: 'CONEXAO_REVOGADA',
      detalhe: obterInstituicao(estado, conexao.instituicaoId)?.nome ?? null,
    },
    demo.agora(),
    demo.gerarIdRegistro,
  );
}

/** R15 com outro membro: a conexão sai por inteiro, sem `REVOGADA` e sem auditoria de revogação. */
export function excluirConexaoPorInteiro(demo: Demonstracao, conexao: ConexaoDemonstracao): void {
  apagarDadosDaConexao(demo.estado, conexao.espacoId, conexao.id);
  remover(demo.estado.conexoes, (item) => item.id === conexao.id);
}

/** Espaço que sai com tudo o que é dele: aceite de quem muda de espaço e R15 de único membro. */
export function apagarEspaco(demo: Demonstracao, espacoId: string): void {
  const { estado } = demo;
  for (const conexao of estado.conexoes.filter((item) => item.espacoId === espacoId)) {
    excluirConexaoPorInteiro(demo, conexao);
  }
  remover(estado.alertas, (alerta) => alerta.espacoId === espacoId);
  remover(estado.envelopes, (envelope) => envelope.espacoId === espacoId);
  remover(estado.convites, (convite) => convite.espacoId === espacoId);
  remover(estado.auditoria, (registro) => registro.espacoId === espacoId);
  remover(estado.membros, (membro) => membro.espacoId === espacoId);
  remover(estado.espacos, (espaco) => espaco.id === espacoId);
}
