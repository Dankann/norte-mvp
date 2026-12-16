import { Injectable } from '@nestjs/common';
import { decidirExclusaoConta } from '@norte/domain';
import { AlertaService } from '../alertas/alerta.service.js';
import { UsuarioRepository } from '../auth/usuario.repository.js';
import { DominioException } from '../comum/dominio.exception.js';
import type { UsuarioContexto } from '../comum/usuario-contexto.js';
import { ConexaoRepository } from '../conexoes/conexao.repository.js';
import { ConexaoService } from '../conexoes/conexao.service.js';
import { AuditoriaRepository } from '../privacidade/auditoria.repository.js';
import { TransacaoBanco, type ClienteBanco } from '../prisma/transacao-banco.js';
import { EspacoRepository } from './espaco.repository.js';
import { EspacoService } from './espaco.service.js';

@Injectable()
export class ExclusaoContaService {
  constructor(
    private readonly espacos: EspacoRepository,
    private readonly espacoService: EspacoService,
    private readonly conexoes: ConexaoRepository,
    private readonly conexaoService: ConexaoService,
    private readonly usuarios: UsuarioRepository,
    private readonly auditoria: AuditoriaRepository,
    private readonly alertas: AlertaService,
    private readonly banco: TransacaoBanco,
  ) {}

  /**
   * `DELETE /me` (R15), numa transação. Único membro: sai o espaço com tudo. Com outro membro: as
   * conexões de quem saiu são apagadas por inteiro, o outro membro vira titular se for o caso, a
   * auditoria de quem saiu fica sem `usuario_id` e grava-se `CONTA_EXCLUIDA`. O administrador
   * recebe 403.
   */
  async excluir(usuario: UsuarioContexto): Promise<void> {
    const membros = usuario.espacoId ? await this.espacos.listarMembros(usuario.espacoId) : [];
    const decisao = decidirExclusaoConta({
      papelSistema: usuario.papelSistema,
      papelEspaco: usuario.papelEspaco,
      quantidadeMembros: membros.length,
    });
    if ('recusa' in decisao) {
      throw DominioException.de(decisao.recusa);
    }
    const { usuarioId, espacoId } = usuario;
    const identidade = await this.usuarios.buscarIdentidade(usuarioId);
    if (!identidade || espacoId === null) {
      throw new DominioException('NAO_AUTENTICADO');
    }

    if (decisao.modo === 'APAGAR_ESPACO') {
      await this.banco.executar(async (cliente) => {
        await this.apagarConexoesDoUsuario(usuarioId, cliente);
        await this.espacoService.apagarEspacoNaTransacao(espacoId, cliente);
        await this.auditoria.anonimizarUsuario(usuarioId, cliente);
        await this.usuarios.apagar(usuarioId, cliente);
      });
      return;
    }

    const outroMembro = membros.find((membro) => membro.usuarioId !== usuarioId);
    await this.banco.executar(async (cliente) => {
      await this.apagarConexoesDoUsuario(usuarioId, cliente);
      await this.espacos.removerMembro(espacoId, usuarioId, cliente);
      if (decisao.promoverOutroMembro && outroMembro) {
        await this.espacos.promoverATitular(espacoId, outroMembro.usuarioId, cliente);
      }
      await this.auditoria.anonimizarUsuario(usuarioId, cliente);
      await this.auditoria.registrar(
        espacoId,
        { usuarioId: null, acao: 'CONTA_EXCLUIDA', detalhe: identidade.nome },
        cliente,
      );
      await this.usuarios.apagar(usuarioId, cliente);
    });
    await this.alertas.recalcular(espacoId);
  }

  /**
   * As conexões consentidas por quem sai, por inteiro e sem `CONEXAO_REVOGADA`. Inclui as que
   * ficaram `REVOGADA` num espaço de onde ele foi removido, que ainda apontam para ele.
   */
  private async apagarConexoesDoUsuario(usuarioId: string, cliente: ClienteBanco): Promise<void> {
    for (const conexao of await this.conexoes.listarConsentidasPorUsuario(usuarioId, cliente)) {
      await this.conexaoService.excluirPorInteiroNaTransacao(conexao.espacoId, conexao.id, cliente);
    }
  }
}
