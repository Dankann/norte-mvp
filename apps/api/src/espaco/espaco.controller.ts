import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { ConviteResposta, EspacoResposta } from '@norte/domain';
import { MembroAtual, RotaFinanceira } from '../comum/acesso.decorator.js';
import type { MembroContexto } from '../comum/usuario-contexto.js';
import { ConviteService } from './convite.service.js';
import { CriarConviteDto } from './dto/criar-convite.dto.js';
import { UsuarioIdParamDto } from './dto/usuario-id-param.dto.js';
import { EspacoService } from './espaco.service.js';

// Convidar e remover cabem só ao titular, mas a recusa sai das funções do domínio, com as
// mensagens da R3, e não do guard.
@ApiTags('espaco')
@RotaFinanceira()
@Controller('espaco')
export class EspacoController {
  constructor(
    private readonly espacos: EspacoService,
    private readonly convites: ConviteService,
  ) {}

  @Get()
  obter(@MembroAtual() membro: MembroContexto): Promise<EspacoResposta> {
    return this.espacos.obter(membro.espacoId);
  }

  @Post('convites')
  @HttpCode(HttpStatus.CREATED)
  convidar(
    @MembroAtual() membro: MembroContexto,
    @Body() { email }: CriarConviteDto,
  ): Promise<ConviteResposta> {
    return this.convites.criar(membro, email);
  }

  @Delete('membros/:usuarioId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remover(
    @MembroAtual() membro: MembroContexto,
    @Param() { usuarioId }: UsuarioIdParamDto,
  ): Promise<void> {
    await this.espacos.removerMembro(membro, usuarioId);
  }
}
