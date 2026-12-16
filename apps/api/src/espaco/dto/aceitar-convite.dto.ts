import { ApiPropertyOptional } from '@nestjs/swagger';
import { TAMANHO_MINIMO_SENHA } from '@norte/domain';
import { IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Quem não tem conta envia `{ nome, senha }`; quem tem envia corpo vazio e o próprio token de
 * acesso. Os dois campos são opcionais aqui, e o service exige os dois quando cria o usuário.
 */
export class AceitarConviteDto {
  @ApiPropertyOptional({ example: 'Letícia Pires' })
  @IsOptional()
  @IsString({ message: 'Informe o nome.' })
  @IsNotEmpty({ message: 'Informe o nome.' })
  @MaxLength(120, { message: 'O nome pode ter até 120 caracteres.' })
  nome?: string;

  @ApiPropertyOptional({ minLength: TAMANHO_MINIMO_SENHA })
  @IsOptional()
  @IsString({ message: 'Informe a senha.' })
  @MinLength(TAMANHO_MINIMO_SENHA, {
    message: `A senha precisa ter no mínimo ${TAMANHO_MINIMO_SENHA} caracteres.`,
  })
  senha?: string;
}
