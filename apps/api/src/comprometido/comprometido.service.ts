import { Injectable } from '@nestjs/common';
import {
  DIAS_PADRAO_COMPROMETIDO,
  calcularComprometido,
  obterHoje,
  validarDiasComprometido,
  type ComprometidoResposta,
  type Data,
} from '@norte/domain';
import { lancarSeInvalido } from '../comum/dominio.exception.js';
import { FaturaRepository } from '../contas/fatura.repository.js';
import { TransacaoRepository } from '../transacoes/transacao.repository.js';
import { RecorrenciaRepository } from './recorrencia.repository.js';

@Injectable()
export class ComprometidoService {
  constructor(
    private readonly faturas: FaturaRepository,
    private readonly transacoes: TransacaoRepository,
    private readonly recorrencias: RecorrenciaRepository,
  ) {}

  /** `GET /comprometido` (R8): `dias` de 1 a 90, padrão 30. Fora da faixa responde 400. */
  async calcular(
    espacoId: string,
    dias: number = DIAS_PADRAO_COMPROMETIDO,
    hoje: Data = obterHoje(),
  ): Promise<ComprometidoResposta> {
    lancarSeInvalido(validarDiasComprometido(dias));
    const [faturas, transacoes, recorrencias] = await Promise.all([
      this.faturas.listarEntradas(espacoId),
      this.transacoes.listarEntradas(espacoId),
      this.recorrencias.listarEntradas(espacoId),
    ]);
    return calcularComprometido({ faturas, transacoes, recorrencias }, hoje, dias);
  }
}
