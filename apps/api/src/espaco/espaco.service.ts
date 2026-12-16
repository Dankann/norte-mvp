import { Injectable } from '@nestjs/common';
import {
  avaliarRemocaoMembro,
  compararTextos,
  montarNomeEspaco,
  verificarConviteExpirado,
  type ConviteResposta,
  type EspacoResposta,
  type MembroResposta,
} from '@norte/domain';
import { AlertaRepository } from '../alertas/alerta.repository.js';
import { AlertaService } from '../alertas/alerta.service.js';
import { DominioException, lancarSeRecusado } from '../comum/dominio.exception.js';
import type { MembroContexto } from '../comum/usuario-contexto.js';
import { ConexaoRepository } from '../conexoes/conexao.repository.js';
import { ConexaoService } from '../conexoes/conexao.service.js';
import { EnvelopeRepository } from '../envelopes/envelope.repository.js';
import { AuditoriaRepository } from '../privacidade/auditoria.repository.js';
import { TransacaoBanco, type ClienteBanco } from '../prisma/transacao-banco.js';
import { ConviteRepository } from './convite.repository.js';
import { EspacoRepository } from './espaco.repository.js';

/** Titular primeiro, depois por nome. */
function ordenarMembros(membros: readonly MembroResposta[]): MembroResposta[] {
  return [...membros].sort(
    (a, b) =>
      Number(b.papel === 'TITULAR') - Number(a.papel === 'TITULAR') ||
      compararTextos(a.nome, b.nome),
  );
}

@Injectable()
export class EspacoService {
  constructor(
    private readonly espacos: EspacoRepository,
    private readonly convites: ConviteRepository,
    private readonly conexoes: ConexaoRepository,
    private readonly conexaoService: ConexaoService,
    private readonly envelopes: EnvelopeRepository,
    private readonly alertasGravados: AlertaRepository,
    private readonly alertas: AlertaService,
    private readonly auditoria: AuditoriaRepository,
    private readonly banco: TransacaoBanco,
  ) {}

  /** `GET /espaco`: membros e convites. Convite `PENDENTE` vencido é gravado como `EXPIRADO` antes. */
  async obter(espacoId: string, agora: Date = new Date()): Promise<EspacoResposta> {
    const espaco = await this.espacos.buscar(espacoId);
    if (!espaco) {
      throw new DominioException('NAO_ENCONTRADO');
    }
    const [membros, convites] = await Promise.all([
      this.espacos.listarMembros(espacoId),
      this.listarConvites(espacoId, agora),
    ]);
    return { ...espaco, membros: ordenarMembros(membros), convites };
  }

  /** Convites do espaço com os vencidos já gravados como `EXPIRADO` (R3). */
  async listarConvites(espacoId: string, agora: Date): Promise<ConviteResposta[]> {
    const convites = await this.convites.listar(espacoId);
    const vencidos = convites.filter((convite) => verificarConviteExpirado(convite, agora));
    if (vencidos.length === 0) {
      return convites;
    }
    await this.convites.marcarExpirados(
      espacoId,
      vencidos.map((convite) => convite.id),
    );
    const idsVencidos = new Set(vencidos.map((convite) => convite.id));
    return convites.map((convite) =>
      idsVencidos.has(convite.id) ? { ...convite, status: 'EXPIRADO' } : convite,
    );
  }

  /** Para o agendador, que percorre todos os espaços. */
  listarIds(): Promise<string[]> {
    return this.espacos.listarIds();
  }

  /**
   * `DELETE /espaco/membros/{usuarioId}`, numa transação: revoga pela R5 as conexões que o membro
   * consentiu, tira o membro, cria para ele um espaço Free novo como titular e grava
   * `MEMBRO_REMOVIDO`. Os alertas do espaço são recalculados depois.
   */
  async removerMembro(solicitante: MembroContexto, usuarioId: string): Promise<void> {
    const { espacoId } = solicitante;
    const membros = await this.espacos.listarMembros(espacoId);
    const alvo = membros.find((membro) => membro.usuarioId === usuarioId) ?? null;
    lancarSeRecusado(
      avaliarRemocaoMembro({
        papelSolicitante: solicitante.papelEspaco,
        papelAlvo: alvo?.papel ?? null,
      }),
    );
    if (!alvo) {
      throw new DominioException('NAO_ENCONTRADO');
    }
    const consentidas = (await this.conexoes.listar(espacoId)).filter(
      (conexao) => conexao.usuarioId === alvo.usuarioId && conexao.status !== 'REVOGADA',
    );
    await this.banco.executar(async (cliente) => {
      for (const conexao of consentidas) {
        await this.conexaoService.revogarNaTransacao(
          espacoId,
          conexao,
          solicitante.usuarioId,
          cliente,
        );
      }
      await this.espacos.removerMembro(espacoId, alvo.usuarioId, cliente);
      await this.espacos.criarComTitular(montarNomeEspaco(alvo.nome), alvo.usuarioId, cliente);
      await this.auditoria.registrar(
        espacoId,
        { usuarioId: solicitante.usuarioId, acao: 'MEMBRO_REMOVIDO', detalhe: alvo.nome },
        cliente,
      );
    });
    await this.alertas.recalcular(espacoId);
  }

  /**
   * Apaga o espaço com tudo o que é dele, das dependentes para as principais (ADR-13): as conexões
   * com os dados delas, os alertas, os envelopes, os convites, a auditoria, os vínculos e o espaço.
   * Usado no aceite de convite de quem muda de espaço e na R15 de único membro.
   */
  async apagarEspacoNaTransacao(espacoId: string, cliente: ClienteBanco): Promise<void> {
    for (const conexao of await this.conexoes.listar(espacoId, cliente)) {
      await this.conexaoService.excluirPorInteiroNaTransacao(espacoId, conexao.id, cliente);
    }
    await this.alertasGravados.apagarDoEspaco(espacoId, cliente);
    await this.envelopes.apagarDoEspaco(espacoId, cliente);
    await this.convites.apagarDoEspaco(espacoId, cliente);
    await this.auditoria.apagarDoEspaco(espacoId, cliente);
    await this.espacos.apagarComMembros(espacoId, cliente);
  }
}
