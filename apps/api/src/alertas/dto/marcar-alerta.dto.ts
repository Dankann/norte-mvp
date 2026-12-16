import { ApiProperty } from '@nestjs/swagger';
import type { MarcarAlertaRequisicao } from '@norte/domain';
import { IsBoolean } from 'class-validator';

export class MarcarAlertaDto implements MarcarAlertaRequisicao {
  @ApiProperty({ example: true })
  @IsBoolean({ message: 'lido precisa ser verdadeiro ou falso.' })
  lido: boolean;
}
