import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { ContaResposta } from '@norte/domain';
import { MembroAtual, RotaFinanceira } from '../comum/acesso.decorator.js';
import type { MembroContexto } from '../comum/usuario-contexto.js';
import { ContaService } from './conta.service.js';

@ApiTags('contas')
@RotaFinanceira()
@Controller('contas')
export class ContaController {
  constructor(private readonly contas: ContaService) {}

  @Get()
  listar(@MembroAtual() membro: MembroContexto): Promise<ContaResposta[]> {
    return this.contas.listar(membro.espacoId);
  }
}
