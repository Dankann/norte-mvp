import { ApiProperty } from '@nestjs/swagger';
import type { CriarConviteRequisicao } from '@norte/domain';
import { IsEmail } from 'class-validator';

export class CriarConviteDto implements CriarConviteRequisicao {
  @ApiProperty({ example: 'leticia@norte.example' })
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  email: string;
}
