import { ApiProperty } from '@nestjs/swagger';
import type { CriarCategoriaRequisicao } from '@norte/domain';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/** Corpo de `POST /admin/categorias` e de `PATCH /admin/categorias/{id}`. */
export class CategoriaDto implements CriarCategoriaRequisicao {
  @ApiProperty({ example: 'Pets' })
  @IsString({ message: 'Informe o nome.' })
  @IsNotEmpty({ message: 'Informe o nome.' })
  @MaxLength(60, { message: 'O nome pode ter até 60 caracteres.' })
  nome: string;
}
