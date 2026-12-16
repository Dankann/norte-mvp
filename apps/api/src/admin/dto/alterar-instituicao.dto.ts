import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  TIPOS_INSTITUICAO,
  type AlterarInstituicaoRequisicao,
  type TipoInstituicao,
} from '@norte/domain';
import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class AlterarInstituicaoDto implements AlterarInstituicaoRequisicao {
  @ApiPropertyOptional({ example: 'Banco Solário' })
  @IsOptional()
  @IsString({ message: 'Informe o nome.' })
  @IsNotEmpty({ message: 'Informe o nome.' })
  @MaxLength(120, { message: 'O nome pode ter até 120 caracteres.' })
  nome?: string;

  @ApiPropertyOptional({ enum: TIPOS_INSTITUICAO })
  @IsOptional()
  @IsIn(TIPOS_INSTITUICAO, { message: 'tipo precisa ser BANCO, CARTEIRA ou CORRETORA.' })
  tipo?: TipoInstituicao;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean({ message: 'ativa precisa ser verdadeiro ou falso.' })
  ativa?: boolean;
}
