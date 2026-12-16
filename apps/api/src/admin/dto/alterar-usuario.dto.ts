import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  PLANOS,
  STATUS_USUARIO,
  type AlterarUsuarioAdminRequisicao,
  type Plano,
  type StatusUsuario,
} from '@norte/domain';
import { IsIn, IsOptional } from 'class-validator';

/** Ao menos um dos dois; quem confere é `avaliarAlteracaoUsuarioAdmin`. */
export class AlterarUsuarioDto implements AlterarUsuarioAdminRequisicao {
  @ApiPropertyOptional({ enum: STATUS_USUARIO })
  @IsOptional()
  @IsIn(STATUS_USUARIO, { message: 'status precisa ser ATIVO ou BLOQUEADO.' })
  status?: StatusUsuario;

  @ApiPropertyOptional({ enum: PLANOS })
  @IsOptional()
  @IsIn(PLANOS, { message: 'plano precisa ser FREE ou NORTE_PLUS.' })
  plano?: Plano;
}
