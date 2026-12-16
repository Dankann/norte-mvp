import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { ResumoResposta } from '@norte/domain';
import { MembroAtual, RotaFinanceira } from '../comum/acesso.decorator.js';
import type { MembroContexto } from '../comum/usuario-contexto.js';
import { ResumoService } from './resumo.service.js';

@ApiTags('resumo')
@RotaFinanceira()
@Controller('resumo')
export class ResumoController {
  constructor(private readonly resumo: ResumoService) {}

  @Get()
  obter(@MembroAtual() membro: MembroContexto): Promise<ResumoResposta> {
    return this.resumo.obter(membro.espacoId);
  }
}
