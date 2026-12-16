import { Injectable } from '@nestjs/common';
import type { Data, Escopo, Instante, RegraEntrada } from '@norte/domain';
import {
  montarDadosDaConexao,
  montarEstadoDeDemonstracao,
  montarTransacoesDaSincronizacao,
  obterCargaDaInstituicao,
  type DadosDaConexao,
  type EstadoDemonstracao,
  type TransacaoDemonstracao,
} from '@norte/fixtures';

/** O que identifica a carga de uma conexão: instituição, espaço, escopos e o dia da conexão. */
export interface PedidoDaConexao {
  instituicaoId: string;
  espacoId: string;
  escopos: readonly Escopo[];
  /** Dia de `consentido_em` em São Paulo. As datas relativas da carga partem dele (ADR-10). */
  referencia: Data;
}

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

  /**
   * Contas dos tipos que os escopos permitem, faturas, recorrências e transações com data até a
   * referência, categorizadas pela R7 com as regras recebidas.
   */
  montarDadosDaConexao(
    pedido: PedidoDaConexao & {
      conexaoId: string;
      regras: readonly RegraEntrada[];
      gerarId: () => string;
    },
  ): DadosDaConexao {
    return montarDadosDaConexao({
      conexaoId: pedido.conexaoId,
      espacoId: pedido.espacoId,
      carga: obterCargaDaInstituicao(pedido),
      regras: pedido.regras,
      gerarId: pedido.gerarId,
    });
  }

  /** Transações da carga com data até `hoje` que a conexão ainda não tem, prontas para gravar. */
  montarTransacoesDaSincronizacao(
    pedido: PedidoDaConexao & {
      hoje: Data;
      contas: readonly { id: string; apelido: string }[];
      faturas: readonly { id: string; contaId: string; vencimento: Data }[];
      existentes: readonly { contaId: string; idExterno: string }[];
      regras: readonly RegraEntrada[];
      gerarId: () => string;
    },
  ): TransacaoDemonstracao[] {
    return montarTransacoesDaSincronizacao({
      carga: obterCargaDaInstituicao(pedido),
      contas: pedido.contas,
      faturas: pedido.faturas,
      existentes: pedido.existentes,
      regras: pedido.regras,
      gerarId: pedido.gerarId,
    });
  }
}
