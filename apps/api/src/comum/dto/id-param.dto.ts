import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/** `{id}` das rotas. Um id fora do formato responde 400 antes de chegar ao banco. */
export class IdParamDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all', { message: 'O id precisa ser um uuid.' })
  id: string;
}
