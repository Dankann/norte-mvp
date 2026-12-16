import { Injectable } from '@nestjs/common';
import type { ConexaoResposta } from '@norte/domain';
import { DominioException } from '../comum/dominio.exception.js';
import { ConexaoRepository } from './conexao.repository.js';

@Injectable()
export class ConexaoService {
  constructor(private readonly conexoes: ConexaoRepository) {}

  /** Conexão do espaço. A de outro espaço responde 404, nunca 403 (R1). */
  async obter(espacoId: string, conexaoId: string): Promise<ConexaoResposta> {
    const conexao = await this.conexoes.buscarPorId(espacoId, conexaoId);
    if (!conexao) {
      throw new DominioException('NAO_ENCONTRADO');
    }
    return conexao;
  }
}
