import { Injectable } from '@nestjs/common';
import {
  calcularAlertas,
  normalizarPaginacao,
  obterHoje,
  ordenarPorCriadoEmDesc,
  paginar,
  validarPaginacao,
  type AlertaCalculado,
  type AlertaResposta,
  type ConsultaAlertas,
  type Data,
  type Paginado,
} from '@norte/domain';
import { DominioException, lancarSeInvalido } from '../comum/dominio.exception.js';
import { RecorrenciaRepository } from '../comprometido/recorrencia.repository.js';
import { ContaRepository } from '../contas/conta.repository.js';
import { FaturaRepository } from '../contas/fatura.repository.js';
import { EnvelopeRepository } from '../envelopes/envelope.repository.js';
import { TransacaoRepository } from '../transacoes/transacao.repository.js';
import { AlertaRepository } from './alerta.repository.js';

@Injectable()
export class AlertaService {
  constructor(
    private readonly contas: ContaRepository,
    private readonly faturas: FaturaRepository,
    private readonly transacoes: TransacaoRepository,
    private readonly recorrencias: RecorrenciaRepository,
    private readonly envelopes: EnvelopeRepository,
    private readonly alertas: AlertaRepository,
  ) {}

  /**
   * Único caminho que cria alertas (ADR-08 e ADR-11), chamado pelo seed, pelo agendador e depois
   * de cada escrita que muda dado financeiro. Lê o estado do espaço, calcula com o domínio e grava
   * por upsert na chave. Pode rodar quantas vezes for sem duplicar, sem mudar `lido` e sem apagar.
   */
  async recalcular(espacoId: string, hoje: Data = obterHoje()): Promise<AlertaCalculado[]> {
    const [contas, faturas, transacoes, recorrencias, envelopes] = await Promise.all([
      this.contas.listarEntradas(espacoId),
      this.faturas.listarEntradas(espacoId),
      this.transacoes.listarEntradas(espacoId),
      this.recorrencias.listarEntradas(espacoId),
      this.envelopes.listarEntradas(espacoId),
    ]);
    const calculados = calcularAlertas(
      { contas, faturas, transacoes, recorrencias, envelopes },
      hoje,
    );
    await this.alertas.gravarPorChave(espacoId, calculados);
    return calculados;
  }

  /** `GET /alertas`: paginado, o mais recente primeiro. */
  async listar(espacoId: string, consulta: ConsultaAlertas): Promise<Paginado<AlertaResposta>> {
    lancarSeInvalido(validarPaginacao(consulta));
    const alertas = await this.alertas.listar(espacoId);
    return paginar(ordenarPorCriadoEmDesc(alertas), normalizarPaginacao(consulta));
  }

  /** `PATCH /alertas/{id}`: a única forma de mudar `lido`. */
  async marcarLido(espacoId: string, alertaId: string, lido: boolean): Promise<AlertaResposta> {
    await this.obter(espacoId, alertaId);
    await this.alertas.marcarLido(espacoId, alertaId, lido);
    return this.obter(espacoId, alertaId);
  }

  private async obter(espacoId: string, alertaId: string): Promise<AlertaResposta> {
    const alerta = await this.alertas.buscarPorId(espacoId, alertaId);
    if (!alerta) {
      throw new DominioException('NAO_ENCONTRADO');
    }
    return alerta;
  }
}
