import { ApiProperty } from '@nestjs/swagger';
import type { CriarEnvelopeRequisicao } from '@norte/domain';
import { IsInt, IsPositive, IsUUID, Max } from 'class-validator';
import { EhMes, MAXIMO_CENTAVOS } from '../../comum/dto/validadores.js';

export class CriarEnvelopeDto implements CriarEnvelopeRequisicao {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all', { message: 'Informe o id da categoria.' })
  categoriaId: string;

  @ApiProperty({ example: '2026-12', description: 'AAAA-MM' })
  @EhMes({ message: 'mes deve estar no formato AAAA-MM.' })
  mes: string;

  @ApiProperty({ example: 80000, description: 'Centavos' })
  @IsInt({ message: 'O limite precisa ser um número inteiro de centavos.' })
  @IsPositive({ message: 'O limite precisa ser positivo.' })
  @Max(MAXIMO_CENTAVOS, { message: 'O limite é grande demais.' })
  limiteCentavos: number;
}
