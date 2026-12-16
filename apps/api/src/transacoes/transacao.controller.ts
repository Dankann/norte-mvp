import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Paginado, TransacaoResposta } from '@norte/domain';
import { MembroAtual, RotaFinanceira } from '../comum/acesso.decorator.js';
import { IdParamDto } from '../comum/dto/id-param.dto.js';
import type { MembroContexto } from '../comum/usuario-contexto.js';
import { ConsultaTransacoesDto } from './dto/consulta-transacoes.dto.js';
import { ReclassificarTransacaoDto } from './dto/reclassificar-transacao.dto.js';
import { TransacaoService } from './transacao.service.js';

@ApiTags('transacoes')
@RotaFinanceira()
@Controller('transacoes')
export class TransacaoController {
  constructor(private readonly transacoes: TransacaoService) {}

  /** Extrato unificado: `data` decrescente e depois `id`. */
  @Get()
  listar(
    @MembroAtual() membro: MembroContexto,
    @Query() consulta: ConsultaTransacoesDto,
  ): Promise<Paginado<TransacaoResposta>> {
    return this.transacoes.listar(membro.espacoId, consulta);
  }

  @Patch(':id')
  reclassificar(
    @MembroAtual() membro: MembroContexto,
    @Param() { id }: IdParamDto,
    @Body() { categoriaId }: ReclassificarTransacaoDto,
  ): Promise<TransacaoResposta> {
    return this.transacoes.reclassificar(membro.espacoId, id, categoriaId);
  }
}
