import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class TokenConviteParamDto {
  @ApiProperty()
  @IsString({ message: 'Informe o token do convite.' })
  @IsNotEmpty({ message: 'Informe o token do convite.' })
  @MaxLength(200, { message: 'Token de convite inválido.' })
  token: string;
}
