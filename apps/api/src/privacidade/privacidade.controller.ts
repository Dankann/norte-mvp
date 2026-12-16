import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  TIPO_CONTEUDO_CSV,
  type ExportacaoResposta,
  type Paginado,
  type RegistroAuditoriaResposta,
} from '@norte/domain';
import type { Response } from 'express';
import { MembroAtual, RotaFinanceira } from '../comum/acesso.decorator.js';
import { ConsultaPaginadaDto } from '../comum/dto/consulta-paginada.dto.js';
import type { MembroContexto } from '../comum/usuario-contexto.js';
import { ConsultaExportacaoDto } from './dto/consulta-exportacao.dto.js';
import { PrivacidadeService } from './privacidade.service.js';

@ApiTags('privacidade')
@RotaFinanceira()
@Controller('privacidade')
export class PrivacidadeController {
  constructor(private readonly privacidade: PrivacidadeService) {}

  @Get('auditoria')
  listarAuditoria(
    @MembroAtual() membro: MembroContexto,
    @Query() consulta: ConsultaPaginadaDto,
  ): Promise<Paginado<RegistroAuditoriaResposta>> {
    return this.privacidade.listarAuditoria(membro.espacoId, consulta);
  }

  /** JSON com os dados do espaço, ou CSV com as transações. */
  @Get('exportacao')
  async exportar(
    @MembroAtual() membro: MembroContexto,
    @Query() { formato }: ConsultaExportacaoDto,
    @Res({ passthrough: true }) resposta: Response,
  ): Promise<ExportacaoResposta | string> {
    const exportacao = await this.privacidade.exportar(membro, formato);
    if (exportacao.formato === 'csv') {
      resposta.type(TIPO_CONTEUDO_CSV);
    }
    return exportacao.conteudo;
  }
}
