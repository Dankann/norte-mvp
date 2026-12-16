import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { EnvelopeResposta } from '@norte/domain';
import { MembroAtual, RotaFinanceira } from '../comum/acesso.decorator.js';
import { IdParamDto } from '../comum/dto/id-param.dto.js';
import type { MembroContexto } from '../comum/usuario-contexto.js';
import { AlterarEnvelopeDto } from './dto/alterar-envelope.dto.js';
import { ConsultaEnvelopesDto } from './dto/consulta-envelopes.dto.js';
import { CriarEnvelopeDto } from './dto/criar-envelope.dto.js';
import { EnvelopeService } from './envelope.service.js';

@ApiTags('envelopes')
@RotaFinanceira()
@Controller('envelopes')
export class EnvelopeController {
  constructor(private readonly envelopes: EnvelopeService) {}

  /** Envelopes do mês, pelo nome da categoria. */
  @Get()
  listar(
    @MembroAtual() membro: MembroContexto,
    @Query() consulta: ConsultaEnvelopesDto,
  ): Promise<EnvelopeResposta[]> {
    return this.envelopes.listar(membro.espacoId, consulta);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  criar(
    @MembroAtual() membro: MembroContexto,
    @Body() dados: CriarEnvelopeDto,
  ): Promise<EnvelopeResposta> {
    return this.envelopes.criar(membro.espacoId, dados);
  }

  @Patch(':id')
  alterar(
    @MembroAtual() membro: MembroContexto,
    @Param() { id }: IdParamDto,
    @Body() { limiteCentavos }: AlterarEnvelopeDto,
  ): Promise<EnvelopeResposta> {
    return this.envelopes.alterarLimite(membro.espacoId, id, limiteCentavos);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async apagar(@MembroAtual() membro: MembroContexto, @Param() { id }: IdParamDto): Promise<void> {
    await this.envelopes.apagar(membro.espacoId, id);
  }
}
