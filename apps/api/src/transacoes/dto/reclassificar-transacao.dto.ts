import { ApiProperty } from '@nestjs/swagger';
import type { ReclassificarTransacaoRequisicao } from '@norte/domain';
import { IsUUID } from 'class-validator';

export class ReclassificarTransacaoDto implements ReclassificarTransacaoRequisicao {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all', { message: 'Informe o id da categoria.' })
  categoriaId: string;
}
