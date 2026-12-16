import { ApiPropertyOptional } from '@nestjs/swagger';
import type { ConsultaTransacoes } from '@norte/domain';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { ConsultaPaginadaDto } from '../../comum/dto/consulta-paginada.dto.js';

/** O formato de `de` e `ate` é conferido no service com `validarConsultaTransacoes` do domínio. */
export class ConsultaTransacoesDto extends ConsultaPaginadaDto implements ConsultaTransacoes {
  @ApiPropertyOptional({ format: 'uuid', description: 'Id da conta' })
  @IsOptional()
  @IsUUID('all', { message: 'conta precisa ser um uuid.' })
  conta?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Id da categoria' })
  @IsOptional()
  @IsUUID('all', { message: 'categoria precisa ser um uuid.' })
  categoria?: string;

  @ApiPropertyOptional({ example: '2026-12-01', description: 'AAAA-MM-DD, inclusivo' })
  @IsOptional()
  @IsString({ message: 'de deve estar no formato AAAA-MM-DD.' })
  de?: string;

  @ApiPropertyOptional({ example: '2026-12-31', description: 'AAAA-MM-DD, inclusivo' })
  @IsOptional()
  @IsString({ message: 'ate deve estar no formato AAAA-MM-DD.' })
  ate?: string;

  @ApiPropertyOptional({ description: 'Trecho da descrição, sem diferenciar maiúsculas' })
  @IsOptional()
  @IsString({ message: 'q precisa ser um texto.' })
  q?: string;
}
