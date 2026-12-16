import { ApiProperty } from '@nestjs/swagger';
import type { CriarRegraCategorizacaoRequisicao } from '@norte/domain';
import { IsInt, IsNotEmpty, IsString, IsUUID, MaxLength, Min } from 'class-validator';

export class CriarRegraDto implements CriarRegraCategorizacaoRequisicao {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all', { message: 'Informe o id da categoria.' })
  categoriaId: string;

  @ApiProperty({ example: 'mercado' })
  @IsString({ message: 'Informe o padrão da descrição.' })
  @IsNotEmpty({ message: 'Informe o padrão da descrição.' })
  @MaxLength(120, { message: 'O padrão pode ter até 120 caracteres.' })
  padraoDescricao: string;

  @ApiProperty({ example: 10, description: 'Menor ordem vence quando duas regras casam' })
  @IsInt({ message: 'ordem precisa ser um número inteiro.' })
  @Min(0, { message: 'ordem não pode ser negativa.' })
  ordem: number;
}
