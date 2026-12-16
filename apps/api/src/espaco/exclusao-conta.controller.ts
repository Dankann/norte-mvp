import { Controller, Delete, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { RotaFinanceira, UsuarioAtual } from '../comum/acesso.decorator.js';
import type { UsuarioContexto } from '../comum/usuario-contexto.js';
import { ExclusaoContaService } from './exclusao-conta.service.js';

// `DELETE /me` fica neste módulo porque a R15 mexe no espaço e nos vínculos de membro, como o
// aceite de convite e a remoção do segundo titular. `GET /me` continua no módulo de autenticação.
@ApiTags('me')
@Controller('me')
export class ExclusaoContaController {
  constructor(private readonly exclusao: ExclusaoContaService) {}

  /** R15. O administrador recebe 403. */
  @RotaFinanceira()
  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async excluir(@UsuarioAtual() usuario: UsuarioContexto): Promise<void> {
    await this.exclusao.excluir(usuario);
  }
}
