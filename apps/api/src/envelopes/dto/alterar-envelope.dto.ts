import { ApiProperty } from '@nestjs/swagger';
import type { AlterarEnvelopeRequisicao } from '@norte/domain';
import { IsInt, IsPositive, Max } from 'class-validator';
import { MAXIMO_CENTAVOS } from '../../comum/dto/validadores.js';

export class AlterarEnvelopeDto implements AlterarEnvelopeRequisicao {
  @ApiProperty({ example: 90000, description: 'Centavos' })
  @IsInt({ message: 'O limite precisa ser um número inteiro de centavos.' })
  @IsPositive({ message: 'O limite precisa ser positivo.' })
  @Max(MAXIMO_CENTAVOS, { message: 'O limite é grande demais.' })
  limiteCentavos: number;
}
