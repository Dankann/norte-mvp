import { Injectable } from '@nestjs/common';
import { calcularResumo, obterHoje, type Data, type ResumoResposta } from '@norte/domain';
import { RecorrenciaRepository } from '../comprometido/recorrencia.repository.js';
import { ConexaoRepository } from '../conexoes/conexao.repository.js';
import { ContaRepository } from '../contas/conta.repository.js';
import { FaturaRepository } from '../contas/fatura.repository.js';
import { TransacaoRepository } from '../transacoes/transacao.repository.js';

@Injectable()
export class ResumoService {
  constructor(
    private readonly conexoes: ConexaoRepository,
    private readonly contas: ContaRepository,
    private readonly faturas: FaturaRepository,
    private readonly transacoes: TransacaoRepository,
    private readonly recorrencias: RecorrenciaRepository,
  ) {}

  /** `GET /resumo`: consolidado, comprometido em 30 dias e livre para gastar (R8 e R9). */
  async obter(espacoId: string, hoje: Data = obterHoje()): Promise<ResumoResposta> {
    const [conexoes, contas, faturas, transacoes, recorrencias] = await Promise.all([
      this.conexoes.listar(espacoId),
      this.contas.listarEntradas(espacoId),
      this.faturas.listarEntradas(espacoId),
      this.transacoes.listarEntradas(espacoId),
      this.recorrencias.listarEntradas(espacoId),
    ]);
    return calcularResumo({ contas, faturas, transacoes, recorrencias }, conexoes, hoje);
  }
}
