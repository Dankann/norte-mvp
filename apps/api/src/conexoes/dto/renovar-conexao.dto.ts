import { ApiProperty } from '@nestjs/swagger';
import { PRAZOS_MESES, type PrazoMeses, type RenovarConexaoRequisicao } from '@norte/domain';
import { IsIn } from 'class-validator';

export class RenovarConexaoDto implements RenovarConexaoRequisicao {
  @ApiProperty({ enum: PRAZOS_MESES, example: 6 })
  @IsIn(PRAZOS_MESES, { message: 'O prazo precisa ser 3, 6 ou 12 meses.' })
  prazoMeses: PrazoMeses;
}
