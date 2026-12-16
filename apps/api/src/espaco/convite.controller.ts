import { Body, Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { TokenResposta } from '@norte/domain';
import { PublicaComTokenOpcional, UsuarioOpcional } from '../comum/acesso.decorator.js';
import type { UsuarioContexto } from '../comum/usuario-contexto.js';
import { ConviteService } from './convite.service.js';
import { AceitarConviteDto } from './dto/aceitar-convite.dto.js';
import { TokenConviteParamDto } from './dto/token-convite-param.dto.js';

@ApiTags('espaco')
@Controller('convites')
export class ConviteController {
  constructor(private readonly convites: ConviteService) {}

  /** Público para quem não tem conta; quem tem envia o próprio token de acesso. */
  @PublicaComTokenOpcional()
  @Post(':token/aceitar')
  @HttpCode(HttpStatus.OK)
  aceitar(
    @Param() { token }: TokenConviteParamDto,
    @UsuarioOpcional() usuario: UsuarioContexto | null,
    @Body() dados: AceitarConviteDto,
  ): Promise<TokenResposta> {
    return this.convites.aceitar(token, usuario, dados);
  }
}
