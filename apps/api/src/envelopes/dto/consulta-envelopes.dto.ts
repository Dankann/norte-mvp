import { ApiPropertyOptional } from '@nestjs/swagger';
import type { ConsultaEnvelopes } from '@norte/domain';
import { IsOptional, IsString } from 'class-validator';

/** O formato `AAAA-MM` é conferido no service com `validarConsultaEnvelopes` do domínio. */
export class ConsultaEnvelopesDto implements ConsultaEnvelopes {
  @ApiPropertyOptional({ example: '2026-12', description: 'AAAA-MM; padrão é o mês corrente' })
  @IsOptional()
  @IsString({ message: 'mes deve estar no formato AAAA-MM.' })
  mes?: string;
}
