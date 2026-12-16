import { Injectable } from '@nestjs/common';
import type { Instante } from '@norte/domain';
import { montarEstadoDeDemonstracao, type EstadoDemonstracao } from '@norte/fixtures';

/** Único ponto da API que lê `@norte/fixtures` (ADR-04). Entrega dados; não grava nada. */
@Injectable()
export class FonteDadosService {
  /**
   * Catálogo, usuários, espaços, envelopes e as conexões dos cenários com contas, faturas,
   * transações categorizadas e recorrências. `agora` é o consentimento das conexões, e o dia dele
   * em São Paulo é a referência das datas relativas.
   */
  montarEstadoInicial(agora: Instante, gerarId: () => string): EstadoDemonstracao {
    return montarEstadoDeDemonstracao({ agora, gerarId });
  }
}
