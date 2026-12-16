import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { CategoriaResposta, InstituicaoResposta } from '@norte/domain';
import { RotaFinanceira } from '../comum/acesso.decorator.js';
import { CatalogoService } from './catalogo.service.js';

@ApiTags('catalogo')
@RotaFinanceira()
@Controller()
export class CatalogoController {
  constructor(private readonly catalogo: CatalogoService) {}

  /** Instituições ativas, por nome. */
  @Get('instituicoes')
  listarInstituicoes(): Promise<InstituicaoResposta[]> {
    return this.catalogo.listarInstituicoes();
  }

  /** Categorias, por nome. */
  @Get('categorias')
  listarCategorias(): Promise<CategoriaResposta[]> {
    return this.catalogo.listarCategorias();
  }
}
