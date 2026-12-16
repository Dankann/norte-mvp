import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { AlertaResposta, Paginado } from '@norte/domain';
import { MembroAtual, RotaFinanceira } from '../comum/acesso.decorator.js';
import { ConsultaPaginadaDto } from '../comum/dto/consulta-paginada.dto.js';
import { IdParamDto } from '../comum/dto/id-param.dto.js';
import type { MembroContexto } from '../comum/usuario-contexto.js';
import { AlertaService } from './alerta.service.js';
import { MarcarAlertaDto } from './dto/marcar-alerta.dto.js';

@ApiTags('alertas')
@RotaFinanceira()
@Controller('alertas')
export class AlertaController {
  constructor(private readonly alertas: AlertaService) {}

  @Get()
  listar(
    @MembroAtual() membro: MembroContexto,
    @Query() consulta: ConsultaPaginadaDto,
  ): Promise<Paginado<AlertaResposta>> {
    return this.alertas.listar(membro.espacoId, consulta);
  }

  @Patch(':id')
  marcar(
    @MembroAtual() membro: MembroContexto,
    @Param() { id }: IdParamDto,
    @Body() { lido }: MarcarAlertaDto,
  ): Promise<AlertaResposta> {
    return this.alertas.marcarLido(membro.espacoId, id, lido);
  }
}
