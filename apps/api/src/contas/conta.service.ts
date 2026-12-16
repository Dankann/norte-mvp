import { Injectable } from '@nestjs/common';
import type { ContaResposta } from '@norte/domain';
import { ContaRepository } from './conta.repository.js';

@Injectable()
export class ContaService {
  constructor(private readonly contas: ContaRepository) {}

  /** Contas de todas as conexões do espaço, por apelido. As de conexão revogada já saíram (R5). */
  listar(espacoId: string): Promise<ContaResposta[]> {
    return this.contas.listar(espacoId);
  }
}
