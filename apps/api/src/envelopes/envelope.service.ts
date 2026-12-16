import { Injectable } from '@nestjs/common';
import {
  montarEnvelopeResposta,
  montarPrefixoChaveAlertaEnvelope,
  obterHoje,
  obterMes,
  validarConsultaEnvelopes,
  type ConsultaEnvelopes,
  type CriarEnvelopeRequisicao,
  type Data,
  type EnvelopeEntrada,
  type EnvelopeResposta,
} from '@norte/domain';
import { AlertaRepository } from '../alertas/alerta.repository.js';
import { AlertaService } from '../alertas/alerta.service.js';
import { CatalogoRepository } from '../catalogo/catalogo.repository.js';
import { DominioException, lancarSeInvalido } from '../comum/dominio.exception.js';
import { TransacaoBanco } from '../prisma/transacao-banco.js';
import { TransacaoRepository } from '../transacoes/transacao.repository.js';
import { EnvelopeRepository } from './envelope.repository.js';

@Injectable()
export class EnvelopeService {
  constructor(
    private readonly envelopes: EnvelopeRepository,
    private readonly transacoes: TransacaoRepository,
    private readonly catalogo: CatalogoRepository,
    private readonly alertasGravados: AlertaRepository,
    private readonly alertas: AlertaService,
    private readonly banco: TransacaoBanco,
  ) {}

  /** `GET /envelopes`: os do mês pedido, ou do mês corrente, com consumo e percentual (R10). */
  async listar(
    espacoId: string,
    consulta: ConsultaEnvelopes,
    hoje: Data = obterHoje(),
  ): Promise<EnvelopeResposta[]> {
    lancarSeInvalido(validarConsultaEnvelopes(consulta));
    const [envelopes, transacoes] = await Promise.all([
      this.envelopes.listarEntradas(espacoId, consulta.mes ?? obterMes(hoje)),
      this.transacoes.listarEntradas(espacoId),
    ]);
    return envelopes.map((envelope) => montarEnvelopeResposta(envelope, transacoes));
  }

  /** `POST /envelopes`: um envelope por categoria e mês no espaço; o repetido responde 409. */
  async criar(espacoId: string, requisicao: CriarEnvelopeRequisicao): Promise<EnvelopeResposta> {
    if (!(await this.catalogo.buscarCategoria(requisicao.categoriaId))) {
      throw new DominioException('NAO_ENCONTRADO', 'Categoria não encontrada.');
    }
    const envelopeId = await this.envelopes.criar(espacoId, requisicao);
    if (!envelopeId) {
      throw new DominioException(
        'CONFLITO',
        'O espaço já tem um envelope desta categoria neste mês.',
      );
    }
    await this.alertas.recalcular(espacoId);
    return this.responder(espacoId, await this.obter(espacoId, envelopeId));
  }

  /** `PATCH /envelopes/{id}`: alterar o limite não apaga nem recria alertas já criados (R10). */
  async alterarLimite(
    espacoId: string,
    envelopeId: string,
    limiteCentavos: number,
  ): Promise<EnvelopeResposta> {
    await this.obter(espacoId, envelopeId);
    await this.envelopes.alterarLimite(espacoId, envelopeId, limiteCentavos);
    await this.alertas.recalcular(espacoId);
    return this.responder(espacoId, await this.obter(espacoId, envelopeId));
  }

  /** `DELETE /envelopes/{id}`: o envelope e os alertas `ENVELOPE` dele, na mesma transação. */
  async apagar(espacoId: string, envelopeId: string): Promise<void> {
    await this.obter(espacoId, envelopeId);
    await this.banco.executar(async (cliente) => {
      await this.alertasGravados.apagarPorPrefixo(
        espacoId,
        montarPrefixoChaveAlertaEnvelope(envelopeId),
        cliente,
      );
      await this.envelopes.apagar(espacoId, envelopeId, cliente);
    });
  }

  private async obter(espacoId: string, envelopeId: string): Promise<EnvelopeEntrada> {
    const envelope = await this.envelopes.buscarPorId(espacoId, envelopeId);
    if (!envelope) {
      throw new DominioException('NAO_ENCONTRADO');
    }
    return envelope;
  }

  private async responder(espacoId: string, envelope: EnvelopeEntrada): Promise<EnvelopeResposta> {
    return montarEnvelopeResposta(envelope, await this.transacoes.listarEntradas(espacoId));
  }
}
