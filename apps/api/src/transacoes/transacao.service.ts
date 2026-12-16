import { Injectable } from '@nestjs/common';
import {
  filtrarTransacoes,
  normalizarPaginacao,
  ordenarTransacoes,
  paginar,
  validarConsultaTransacoes,
  type ConsultaTransacoes,
  type Paginado,
  type TransacaoResposta,
} from '@norte/domain';
import { AlertaService } from '../alertas/alerta.service.js';
import { CatalogoRepository } from '../catalogo/catalogo.repository.js';
import { DominioException, lancarSeInvalido } from '../comum/dominio.exception.js';
import { TransacaoRepository } from './transacao.repository.js';

@Injectable()
export class TransacaoService {
  constructor(
    private readonly transacoes: TransacaoRepository,
    private readonly catalogo: CatalogoRepository,
    private readonly alertas: AlertaService,
  ) {}

  /**
   * `GET /transacoes`: filtros, ordem e paginação pelas funções do domínio, as mesmas do modo
   * demonstração, para que os dois modos devolvam a mesma página.
   */
  async listar(
    espacoId: string,
    consulta: ConsultaTransacoes,
  ): Promise<Paginado<TransacaoResposta>> {
    lancarSeInvalido(validarConsultaTransacoes(consulta));
    const transacoes = await this.transacoes.listar(espacoId);
    return paginar(
      ordenarTransacoes(filtrarTransacoes(transacoes, consulta)),
      normalizarPaginacao(consulta),
    );
  }

  /** `PATCH /transacoes/{id}` (R7): troca a categoria, marca como manual e recalcula os alertas. */
  async reclassificar(
    espacoId: string,
    transacaoId: string,
    categoriaId: string,
  ): Promise<TransacaoResposta> {
    await this.obter(espacoId, transacaoId);
    if (!(await this.catalogo.buscarCategoria(categoriaId))) {
      throw new DominioException('NAO_ENCONTRADO', 'Categoria não encontrada.');
    }
    await this.transacoes.reclassificar(espacoId, transacaoId, categoriaId);
    await this.alertas.recalcular(espacoId);
    return this.obter(espacoId, transacaoId);
  }

  private async obter(espacoId: string, transacaoId: string): Promise<TransacaoResposta> {
    const transacao = await this.transacoes.buscarPorId(espacoId, transacaoId);
    if (!transacao) {
      throw new DominioException('NAO_ENCONTRADO');
    }
    return transacao;
  }
}
