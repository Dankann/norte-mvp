import { ApiProperty } from '@nestjs/swagger';
import {
  FORMATOS_EXPORTACAO,
  type ConsultaExportacao,
  type FormatoExportacao,
} from '@norte/domain';
import { IsIn } from 'class-validator';

export class ConsultaExportacaoDto implements ConsultaExportacao {
  @ApiProperty({ enum: FORMATOS_EXPORTACAO })
  @IsIn(FORMATOS_EXPORTACAO, { message: 'formato precisa ser json ou csv.' })
  formato: FormatoExportacao;
}
