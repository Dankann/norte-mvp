import { ApiProperty } from '@nestjs/swagger';
import type { LoginRequisicao } from '@norte/domain';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class LoginDto implements LoginRequisicao {
  @ApiProperty({ example: 'camila@norte.example' })
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  email: string;

  @ApiProperty()
  @IsString({ message: 'Informe a senha.' })
  @IsNotEmpty({ message: 'Informe a senha.' })
  senha: string;
}
