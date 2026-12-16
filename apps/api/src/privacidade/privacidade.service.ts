import { Injectable } from '@nestjs/common';
import {
  gerarCsvTransacoes,
  normalizarPaginacao,
  ordenarPorCriadoEmDesc,
  ordenarTransacoes,
  paginar,
  validarPaginacao,
  type ConsultaAuditoria,
  type ExportacaoResposta,
  type FormatoExportacao,
  type Paginado,
  type RegistroAuditoriaResposta,
} from '@norte/domain';
import { lancarSeInvalido } from '../comum/dominio.exception.js';
import type { MembroContexto } from '../comum/usuario-contexto.js';
import { ConexaoRepository } from '../conexoes/conexao.repository.js';
import { ContaRepository } from '../contas/conta.repository.js';
import { EnvelopeRepository } from '../envelopes/envelope.repository.js';
import { TransacaoRepository } from '../transacoes/transacao.repository.js';
import { AuditoriaRepository } from './auditoria.repository.js';

export type Exportacao =
  { formato: 'json'; conteudo: ExportacaoResposta } | { formato: 'csv'; conteudo: string };

@Injectable()
export class PrivacidadeService {
  constructor(
    private readonly auditoria: AuditoriaRepository,
    private readonly conexoes: ConexaoRepository,
    private readonly contas: ContaRepository,
    private readonly transacoes: TransacaoRepository,
    private readonly envelopes: EnvelopeRepository,
  ) {}

  /** `GET /privacidade/auditoria`: só do espaço do token, o mais recente primeiro (R12). */
  async listarAuditoria(
    espacoId: string,
    consulta: ConsultaAuditoria,
  ): Promise<Paginado<RegistroAuditoriaResposta>> {
    lancarSeInvalido(validarPaginacao(consulta));
    const registros = await this.auditoria.listar(espacoId);
    return paginar(ordenarPorCriadoEmDesc(registros), normalizarPaginacao(consulta));
  }

  /**
   * `GET /privacidade/exportacao`: em JSON, contas, transações, envelopes e consentimentos; em CSV,
   * as transações. As duas gravam `DADOS_EXPORTADOS`, com o formato no detalhe.
   */
  async exportar(membro: MembroContexto, formato: FormatoExportacao): Promise<Exportacao> {
    const { espacoId } = membro;
    const transacoes = ordenarTransacoes(await this.transacoes.listar(espacoId));
    let exportacao: Exportacao;
    if (formato === 'csv') {
      exportacao = { formato, conteudo: gerarCsvTransacoes(transacoes) };
    } else {
      const [contas, envelopes, consentimentos] = await Promise.all([
        this.contas.listar(espacoId),
        this.envelopes.listarEntradas(espacoId),
        this.conexoes.listar(espacoId),
      ]);
      exportacao = { formato, conteudo: { contas, transacoes, envelopes, consentimentos } };
    }
    await this.auditoria.registrar(espacoId, {
      usuarioId: membro.usuarioId,
      acao: 'DADOS_EXPORTADOS',
      detalhe: formato.toUpperCase(),
    });
    return exportacao;
  }
}
