import { ApiPropertyOptional } from '@nestjs/swagger';
import type { ConsultaComprometido } from '@norte/domain';
import { Type } from 'class-transformer';
import { IsOptional } from 'class-validator';

/** A faixa de 1 a 90 é conferida no service com `validarDiasComprometido` do domínio. */
export class ConsultaComprometidoDto implements ConsultaComprometido {
  @ApiPropertyOptional({ minimum: 1, maximum: 90, default: 30 })
  @IsOptional()
  @Type(() => Number)
  dias?: number;
}
