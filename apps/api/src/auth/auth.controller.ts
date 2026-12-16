import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { TokenResposta } from '@norte/domain';
import { Publica } from '../comum/acesso.decorator.js';
import { AuthService } from './auth.service.js';
import { CadastroDto } from './dto/cadastro.dto.js';
import { LoginDto } from './dto/login.dto.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Publica()
  @Post('cadastro')
  @HttpCode(HttpStatus.CREATED)
  cadastrar(@Body() dados: CadastroDto): Promise<TokenResposta> {
    return this.auth.cadastrar(dados);
  }

  @Publica()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  entrar(@Body() dados: LoginDto): Promise<TokenResposta> {
    return this.auth.entrar(dados);
  }
}
