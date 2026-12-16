import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { normalizarEmail } from '@norte/domain';
import { AlertaService } from '../alertas/alerta.service.js';
import { SenhaService } from '../auth/senha.service.js';
import { FonteDadosService } from '../fonte-dados/fonte-dados.service.js';
import { CargaInicialRepository, type ContagemDoEspaco } from './carga-inicial.repository.js';

/**
 * Seed do modo completo: troca todo o conteúdo do banco pela carga fictícia e recalcula os
 * alertas de cada espaço com o mesmo service que o agendador e as escritas usam.
 */
@Injectable()
export class CargaInicialService {
  constructor(
    private readonly fonte: FonteDadosService,
    private readonly senhas: SenhaService,
    private readonly carga: CargaInicialRepository,
    private readonly alertas: AlertaService,
  ) {}

  async popular(agora: Date): Promise<ContagemDoEspaco[]> {
    const estado = this.fonte.montarEstadoInicial(agora, randomUUID);
    const usuarios = await Promise.all(
      estado.usuarios.map(async (usuario) => ({
        id: usuario.id,
        nome: usuario.nome,
        email: normalizarEmail(usuario.email),
        papelSistema: usuario.papelSistema,
        senhaHash: await this.senhas.gerarHash(usuario.senhaDemonstracao),
      })),
    );
    await this.carga.substituirTudo({ ...estado, usuarios });
    for (const espaco of estado.espacos) {
      await this.alertas.recalcular(espaco.id, estado.hoje);
    }
    return this.carga.contarPorEspaco();
  }
}
