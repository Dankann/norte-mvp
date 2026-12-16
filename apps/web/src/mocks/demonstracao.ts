import { obterHoje, type Data } from '@norte/domain';
import { ESPACOS } from '@norte/fixtures';
import {
  criarEstadoMemoria,
  recalcularAlertas,
  type EstadoMemoria,
  type GeradoresDeId,
} from './estado';

const GERADORES_DA_ABA: GeradoresDeId = {
  gerarId: () => crypto.randomUUID(),
  gerarIdRegistro: () => crypto.randomUUID(),
};

/**
 * O modo demonstração inteiro: o estado da aba e o que os handlers precisam para escrever nele.
 * Recarregar a página ou reiniciar a demonstração monta a carga inicial de novo, com o dia de hoje.
 */
export class Demonstracao {
  estado: EstadoMemoria;
  readonly gerarId: () => string;
  readonly gerarIdRegistro: () => string;

  constructor(geradores: GeradoresDeId = GERADORES_DA_ABA) {
    this.gerarId = geradores.gerarId;
    this.gerarIdRegistro = geradores.gerarIdRegistro;
    this.estado = this.montarCargaInicial();
  }

  /** Volta à carga inicial, com os alertas recalculados como no seed. */
  reiniciar(): void {
    this.estado = this.montarCargaInicial();
  }

  agora(): Date {
    return new Date();
  }

  hoje(): Data {
    return obterHoje(this.agora());
  }

  recalcularAlertas(espacoId: string): void {
    recalcularAlertas(this.estado, espacoId, this.hoje(), this.agora(), this.gerarIdRegistro);
  }

  private montarCargaInicial(): EstadoMemoria {
    const agora = this.agora();
    const estado = criarEstadoMemoria(agora, {
      gerarId: this.gerarId,
      gerarIdRegistro: this.gerarIdRegistro,
    });
    for (const espaco of ESPACOS) {
      recalcularAlertas(estado, espaco.id, obterHoje(agora), agora, this.gerarIdRegistro);
    }
    return estado;
  }
}
