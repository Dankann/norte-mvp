import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { ComprometidoResposta } from '@norte/domain';
import { MembroAtual, RotaFinanceira } from '../comum/acesso.decorator.js';
import type { MembroContexto } from '../comum/usuario-contexto.js';
import { ComprometidoService } from './comprometido.service.js';
import { ConsultaComprometidoDto } from './dto/consulta-comprometido.dto.js';

@ApiTags('comprometido')
@RotaFinanceira()
@Controller('comprometido')
export class ComprometidoController {
  constructor(private readonly comprometido: ComprometidoService) {}

  @Get()
  calcular(
    @MembroAtual() membro: MembroContexto,
    @Query() { dias }: ConsultaComprometidoDto,
  ): Promise<ComprometidoResposta> {
    return this.comprometido.calcular(membro.espacoId, dias);
  }
}
