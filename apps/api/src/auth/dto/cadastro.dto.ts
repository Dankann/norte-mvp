import { ApiProperty } from '@nestjs/swagger';
import { TAMANHO_MINIMO_SENHA, type CadastroRequisicao } from '@norte/domain';
import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class CadastroDto implements CadastroRequisicao {
  @ApiProperty({ example: 'Camila Duarte' })
  @IsString({ message: 'Informe o nome.' })
  @IsNotEmpty({ message: 'Informe o nome.' })
  @MaxLength(120, { message: 'O nome pode ter até 120 caracteres.' })
  nome: string;

  @ApiProperty({ example: 'camila@norte.example' })
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  email: string;

  @ApiProperty({ minLength: TAMANHO_MINIMO_SENHA })
  @IsString({ message: 'Informe a senha.' })
  @MinLength(TAMANHO_MINIMO_SENHA, {
    message: `A senha precisa ter no mínimo ${TAMANHO_MINIMO_SENHA} caracteres.`,
  })
  senha: string;
}
