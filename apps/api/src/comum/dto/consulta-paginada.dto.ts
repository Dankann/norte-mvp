import { ApiPropertyOptional } from '@nestjs/swagger';
import type { ConsultaPaginada } from '@norte/domain';
import { Type } from 'class-transformer';
import { IsOptional } from 'class-validator';

/**
 * `pagina` e `tamanho` chegam como texto e viram número aqui. A faixa é conferida no service com
 * `validarPaginacao` do domínio, que também recusa o que não é inteiro.
 */
export class ConsultaPaginadaDto implements ConsultaPaginada {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  pagina?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  tamanho?: number;
}
