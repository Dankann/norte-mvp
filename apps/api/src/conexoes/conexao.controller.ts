import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { ConexaoResposta } from '@norte/domain';
import { MembroAtual, RotaFinanceira } from '../comum/acesso.decorator.js';
import { IdParamDto } from '../comum/dto/id-param.dto.js';
import type { MembroContexto } from '../comum/usuario-contexto.js';
import { ConexaoService } from './conexao.service.js';
import { CriarConexaoDto } from './dto/criar-conexao.dto.js';
import { RenovarConexaoDto } from './dto/renovar-conexao.dto.js';

@ApiTags('conexoes')
@RotaFinanceira()
@Controller('conexoes')
export class ConexaoController {
  constructor(private readonly conexoes: ConexaoService) {}

  /** Conexões do espaço, a mais recente primeiro. As vencidas passam a `EXPIRADA` antes. */
  @Get()
  listar(@MembroAtual() membro: MembroContexto): Promise<ConexaoResposta[]> {
    return this.conexoes.listar(membro.espacoId);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  criar(
    @MembroAtual() membro: MembroContexto,
    @Body() dados: CriarConexaoDto,
  ): Promise<ConexaoResposta> {
    return this.conexoes.criar(membro.espacoId, membro.usuarioId, dados);
  }

  @Post(':id/sincronizar')
  @HttpCode(HttpStatus.OK)
  sincronizar(
    @MembroAtual() membro: MembroContexto,
    @Param() { id }: IdParamDto,
  ): Promise<ConexaoResposta> {
    return this.conexoes.sincronizar(membro.espacoId, id, membro.usuarioId);
  }

  @Post(':id/renovar')
  @HttpCode(HttpStatus.OK)
  renovar(
    @MembroAtual() membro: MembroContexto,
    @Param() { id }: IdParamDto,
    @Body() { prazoMeses }: RenovarConexaoDto,
  ): Promise<ConexaoResposta> {
    return this.conexoes.renovar(membro.espacoId, id, membro.usuarioId, prazoMeses);
  }

  /** Revoga o consentimento (R5). Só quem consentiu. */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revogar(@MembroAtual() membro: MembroContexto, @Param() { id }: IdParamDto): Promise<void> {
    await this.conexoes.revogar(membro.espacoId, id, membro.usuarioId);
  }
}
