import { Injectable } from '@nestjs/common';
import type { CategoriaResposta, InstituicaoResposta } from '@norte/domain';
import { CatalogoRepository } from './catalogo.repository.js';

@Injectable()
export class CatalogoService {
  constructor(private readonly catalogo: CatalogoRepository) {}

  listarInstituicoes(): Promise<InstituicaoResposta[]> {
    return this.catalogo.listarInstituicoesAtivas();
  }

  listarCategorias(): Promise<CategoriaResposta[]> {
    return this.catalogo.listarCategorias();
  }
}
