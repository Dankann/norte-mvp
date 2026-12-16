import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  TIPOS_INSTITUICAO,
  type CriarInstituicaoRequisicao,
  type TipoInstituicao,
} from '@norte/domain';
import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CriarInstituicaoDto implements CriarInstituicaoRequisicao {
  @ApiProperty({ example: 'Banco Solário' })
  @IsString({ message: 'Informe o nome.' })
  @IsNotEmpty({ message: 'Informe o nome.' })
  @MaxLength(120, { message: 'O nome pode ter até 120 caracteres.' })
  nome: string;

  @ApiProperty({ enum: TIPOS_INSTITUICAO })
  @IsIn(TIPOS_INSTITUICAO, { message: 'tipo precisa ser BANCO, CARTEIRA ou CORRETORA.' })
  tipo: TipoInstituicao;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean({ message: 'ativa precisa ser verdadeiro ou falso.' })
  ativa?: boolean;
}
