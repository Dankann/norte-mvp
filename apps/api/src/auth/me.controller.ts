import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { MeResposta } from '@norte/domain';
import { UsuarioAtual } from '../comum/acesso.decorator.js';
import type { UsuarioContexto } from '../comum/usuario-contexto.js';
import { AuthService } from './auth.service.js';

@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  constructor(private readonly auth: AuthService) {}

  /** Para o administrador, `espaco` é nulo. */
  @Get()
  obter(@UsuarioAtual() usuario: UsuarioContexto): Promise<MeResposta> {
    return this.auth.obterMe(usuario.usuarioId);
  }
}
