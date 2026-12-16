import { ApiProperty } from '@nestjs/swagger';
import {
  ESCOPOS,
  PRAZOS_MESES,
  type CriarConexaoRequisicao,
  type Escopo,
  type PrazoMeses,
} from '@norte/domain';
import { ArrayNotEmpty, IsArray, IsIn, IsUUID } from 'class-validator';

const MENSAGEM_ESCOPOS = 'Escolha ao menos um escopo entre CONTAS, CARTOES e INVESTIMENTOS.';

export class CriarConexaoDto implements CriarConexaoRequisicao {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all', { message: 'Informe o id da instituição.' })
  instituicaoId: string;

  @ApiProperty({ enum: ESCOPOS, isArray: true, example: ['CONTAS', 'CARTOES'] })
  @IsArray({ message: MENSAGEM_ESCOPOS })
  @ArrayNotEmpty({ message: MENSAGEM_ESCOPOS })
  @IsIn(ESCOPOS, { each: true, message: MENSAGEM_ESCOPOS })
  escopos: Escopo[];

  @ApiProperty({ enum: PRAZOS_MESES, example: 12 })
  @IsIn(PRAZOS_MESES, { message: 'O prazo precisa ser 3, 6 ou 12 meses.' })
  prazoMeses: PrazoMeses;
}
