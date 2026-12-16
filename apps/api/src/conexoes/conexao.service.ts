import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  avaliarNovaConexao,
  avaliarRenovacao,
  avaliarRevogacao,
  avaliarSincronizacao,
  calcularExpiracaoConexao,
  converterInstanteEmData,
  listarChavesAlertaDasFaturas,
  normalizarEscopos,
  obterHoje,
  verificarConexaoVencida,
  type ConexaoResposta,
  type CriarConexaoRequisicao,
  type Plano,
  type PrazoMeses,
} from '@norte/domain';
import { AlertaRepository } from '../alertas/alerta.repository.js';
import { AlertaService } from '../alertas/alerta.service.js';
import { CatalogoRepository } from '../catalogo/catalogo.repository.js';
import { DominioException, lancarSeRecusado } from '../comum/dominio.exception.js';
import { RecorrenciaRepository } from '../comprometido/recorrencia.repository.js';
import { ContaRepository } from '../contas/conta.repository.js';
import { FaturaRepository } from '../contas/fatura.repository.js';
import { EspacoRepository } from '../espaco/espaco.repository.js';
import { FonteDadosService } from '../fonte-dados/fonte-dados.service.js';
import { AuditoriaRepository } from '../privacidade/auditoria.repository.js';
import { TransacaoBanco, type ClienteBanco } from '../prisma/transacao-banco.js';
import { TransacaoRepository } from '../transacoes/transacao.repository.js';
import { ConexaoRepository } from './conexao.repository.js';

/** O que a revogação precisa da conexão: o id e o nome da instituição, que vai para a auditoria. */
export type ConexaoParaRevogar = Pick<ConexaoResposta, 'id' | 'instituicao'>;

@Injectable()
export class ConexaoService {
  constructor(
    private readonly conexoes: ConexaoRepository,
    private readonly contas: ContaRepository,
    private readonly faturas: FaturaRepository,
    private readonly transacoes: TransacaoRepository,
    private readonly recorrencias: RecorrenciaRepository,
    private readonly alertasGravados: AlertaRepository,
    private readonly alertas: AlertaService,
    private readonly catalogo: CatalogoRepository,
    private readonly espacos: EspacoRepository,
    private readonly auditoria: AuditoriaRepository,
    private readonly fonte: FonteDadosService,
    private readonly banco: TransacaoBanco,
  ) {}

  /** `GET /conexoes`: grava as vencidas como `EXPIRADA` antes de listar (R6). */
  async listar(espacoId: string, agora: Date = new Date()): Promise<ConexaoResposta[]> {
    await this.marcarVencidas(espacoId, agora);
    return this.conexoes.listar(espacoId);
  }

  /** Conexão do espaço. A de outro espaço responde 404, nunca 403 (R1). */
  async obter(espacoId: string, conexaoId: string): Promise<ConexaoResposta> {
    const conexao = await this.conexoes.buscarPorId(espacoId, conexaoId);
    if (!conexao) {
      throw new DominioException('NAO_ENCONTRADO');
    }
    return conexao;
  }

  /**
   * R6: grava como `EXPIRADA` as conexões `ATIVA` com `expira_em` no passado. É o único caminho
   * dessa passagem, usado na listagem, em toda sincronização e pelo agendador. Devolve quantas mudaram.
   */
  async marcarVencidas(espacoId: string, agora: Date = new Date()): Promise<number> {
    const vencidas = (await this.conexoes.listar(espacoId)).filter((conexao) =>
      verificarConexaoVencida(conexao, agora),
    );
    if (vencidas.length > 0) {
      await this.conexoes.marcarExpiradas(
        espacoId,
        vencidas.map((conexao) => conexao.id),
      );
    }
    return vencidas.length;
  }

  /**
   * `POST /conexoes`: R2, uma `ATIVA` por instituição, instituição inativa. Grava a conexão com a
   * carga da fonte de dados e a auditoria numa transação, e depois recalcula os alertas.
   */
  async criar(
    espacoId: string,
    usuarioId: string,
    requisicao: CriarConexaoRequisicao,
    agora: Date = new Date(),
  ): Promise<ConexaoResposta> {
    const instituicao = await this.catalogo.buscarInstituicao(requisicao.instituicaoId);
    if (!instituicao) {
      throw new DominioException('NAO_ENCONTRADO');
    }
    const [plano, conexoes] = await Promise.all([
      this.obterPlano(espacoId),
      this.conexoes.listar(espacoId),
    ]);
    lancarSeRecusado(
      avaliarNovaConexao({
        plano,
        instituicaoId: instituicao.id,
        instituicaoAtiva: instituicao.ativa,
        conexoes,
      }),
    );

    const conexaoId = randomUUID();
    const escopos = normalizarEscopos(requisicao.escopos);
    const dados = this.fonte.montarDadosDaConexao({
      conexaoId,
      instituicaoId: instituicao.id,
      espacoId,
      escopos,
      referencia: obterHoje(agora),
      regras: await this.catalogo.listarRegras(),
      gerarId: randomUUID,
    });
    const consentidoEm = agora.toISOString();
    await this.banco.executar(async (cliente) => {
      await this.conexoes.criarComDados(
        espacoId,
        {
          id: conexaoId,
          usuarioId,
          instituicaoId: instituicao.id,
          escopos,
          consentidoEm,
          expiraEm: calcularExpiracaoConexao(agora, requisicao.prazoMeses),
        },
        dados,
        cliente,
      );
      await this.auditoria.registrar(
        espacoId,
        { usuarioId, acao: 'CONEXAO_CRIADA', detalhe: instituicao.nome },
        cliente,
      );
    });
    await this.alertas.recalcular(espacoId, obterHoje(agora));
    return this.obter(espacoId, conexaoId);
  }

  /** `POST /conexoes/{id}/sincronizar`: permitida aos dois membros, grava `CONEXAO_SINCRONIZADA`. */
  async sincronizar(
    espacoId: string,
    conexaoId: string,
    usuarioId: string,
    agora: Date = new Date(),
  ): Promise<ConexaoResposta> {
    await this.sincronizarConexao(espacoId, conexaoId, usuarioId, agora);
    await this.alertas.recalcular(espacoId, obterHoje(agora));
    return this.obter(espacoId, conexaoId);
  }

  /**
   * Sincronização do agendador: a mesma importação, sem auditoria (R12) e sem recálculo, que o
   * agendador faz uma vez por espaço depois de sincronizar todas as conexões dele.
   */
  async sincronizarSemAuditoria(
    espacoId: string,
    conexaoId: string,
    agora: Date = new Date(),
  ): Promise<void> {
    await this.sincronizarConexao(espacoId, conexaoId, null, agora);
  }

  /** `POST /conexoes/{id}/renovar`: tabela da R6. */
  async renovar(
    espacoId: string,
    conexaoId: string,
    usuarioId: string,
    prazoMeses: PrazoMeses,
    agora: Date = new Date(),
  ): Promise<ConexaoResposta> {
    const conexao = await this.obter(espacoId, conexaoId);
    const [plano, conexoes] = await Promise.all([
      this.obterPlano(espacoId),
      this.conexoes.listar(espacoId),
    ]);
    lancarSeRecusado(avaliarRenovacao({ conexao, solicitanteId: usuarioId, plano, conexoes }));
    await this.banco.executar(async (cliente) => {
      await this.conexoes.renovar(
        espacoId,
        conexaoId,
        calcularExpiracaoConexao(agora, prazoMeses),
        cliente,
      );
      await this.auditoria.registrar(
        espacoId,
        { usuarioId, acao: 'CONEXAO_RENOVADA', detalhe: conexao.instituicao },
        cliente,
      );
    });
    await this.alertas.recalcular(espacoId, obterHoje(agora));
    return this.obter(espacoId, conexaoId);
  }

  /** `DELETE /conexoes/{id}`: só quem consentiu (R4). A R5 roda numa transação e o recálculo depois. */
  async revogar(espacoId: string, conexaoId: string, usuarioId: string): Promise<void> {
    const conexao = await this.obter(espacoId, conexaoId);
    lancarSeRecusado(avaliarRevogacao({ conexao, solicitanteId: usuarioId }));
    await this.banco.executar((cliente) =>
      this.revogarNaTransacao(espacoId, conexao, usuarioId, cliente),
    );
    await this.alertas.recalcular(espacoId);
  }

  /**
   * R5, os quatro passos na ordem, dentro de uma transação já aberta. `autorId` é quem fez a ação:
   * quem consentiu, ou o titular que remove o segundo titular. Quem chama recalcula os alertas
   * depois da transação.
   */
  async revogarNaTransacao(
    espacoId: string,
    conexao: ConexaoParaRevogar,
    autorId: string,
    cliente: ClienteBanco,
  ): Promise<void> {
    await this.conexoes.marcarRevogada(espacoId, conexao.id, cliente);
    await this.apagarDadosDaConexao(espacoId, conexao.id, cliente);
    await this.auditoria.registrar(
      espacoId,
      { usuarioId: autorId, acao: 'CONEXAO_REVOGADA', detalhe: conexao.instituicao },
      cliente,
    );
  }

  /**
   * R15 com outro membro no espaço: a conexão sai por inteiro, com os dados dela, sem ficar como
   * `REVOGADA` e sem auditoria de revogação. Dentro de uma transação já aberta.
   */
  async excluirPorInteiroNaTransacao(
    espacoId: string,
    conexaoId: string,
    cliente: ClienteBanco,
  ): Promise<void> {
    await this.apagarDadosDaConexao(espacoId, conexaoId, cliente);
    await this.conexoes.apagar(espacoId, conexaoId, cliente);
  }

  /**
   * Passos 2 e 3 da R5: as contas da conexão e, com elas, transações, recorrências e faturas, das
   * dependentes para as principais; por fim os alertas `FATURA` e `VENCIMENTO` das faturas apagadas.
   */
  private async apagarDadosDaConexao(
    espacoId: string,
    conexaoId: string,
    cliente: ClienteBanco,
  ): Promise<void> {
    const faturas = await this.faturas.listarDaConexao(espacoId, conexaoId, cliente);
    await this.transacoes.apagarDaConexao(espacoId, conexaoId, cliente);
    await this.recorrencias.apagarDaConexao(espacoId, conexaoId, cliente);
    await this.faturas.apagarDaConexao(espacoId, conexaoId, cliente);
    await this.contas.apagarDaConexao(espacoId, conexaoId, cliente);
    await this.alertasGravados.apagarPorChaves(
      espacoId,
      listarChavesAlertaDasFaturas(faturas.map((fatura) => fatura.id)),
      cliente,
    );
  }

  /**
   * Marca as vencidas, confere que a conexão sincroniza e importa as transações novas numa
   * transação. Com `usuarioId`, é a sincronização manual e grava a auditoria.
   */
  private async sincronizarConexao(
    espacoId: string,
    conexaoId: string,
    usuarioId: string | null,
    agora: Date,
  ): Promise<void> {
    await this.marcarVencidas(espacoId, agora);
    const conexao = await this.obter(espacoId, conexaoId);
    lancarSeRecusado(avaliarSincronizacao(conexao));
    const regras = await this.catalogo.listarRegras();
    await this.banco.executar(async (cliente) => {
      const contas = await this.contas.listarDaConexao(espacoId, conexaoId, cliente);
      const faturas = await this.faturas.listarDaConexao(espacoId, conexaoId, cliente);
      const existentes = await this.transacoes.listarChavesExternasDaConexao(
        espacoId,
        conexaoId,
        cliente,
      );
      const novas = this.fonte.montarTransacoesDaSincronizacao({
        instituicaoId: conexao.instituicaoId,
        espacoId,
        escopos: conexao.escopos,
        referencia: converterInstanteEmData(conexao.consentidoEm),
        hoje: obterHoje(agora),
        contas,
        faturas,
        existentes,
        regras,
        gerarId: randomUUID,
      });
      await this.conexoes.gravarSincronizacao(
        espacoId,
        conexaoId,
        novas,
        agora.toISOString(),
        cliente,
      );
      if (usuarioId !== null) {
        await this.auditoria.registrar(
          espacoId,
          { usuarioId, acao: 'CONEXAO_SINCRONIZADA', detalhe: conexao.instituicao },
          cliente,
        );
      }
    });
  }

  private async obterPlano(espacoId: string): Promise<Plano> {
    const plano = await this.espacos.obterPlano(espacoId);
    if (!plano) {
      throw new DominioException('NAO_ENCONTRADO');
    }
    return plano;
  }
}
