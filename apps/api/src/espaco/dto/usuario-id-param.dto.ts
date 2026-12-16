import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/** `{usuarioId}` de `DELETE /espaco/membros/{usuarioId}`. */
export class UsuarioIdParamDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all', { message: 'O id precisa ser um uuid.' })
  usuarioId: string;
}
