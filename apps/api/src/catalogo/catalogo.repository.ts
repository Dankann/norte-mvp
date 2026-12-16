import { Injectable } from '@nestjs/common';
import {
  ordenarPorNome,
  type CategoriaResposta,
  type InstituicaoResposta,
  type RegraEntrada,
} from '@norte/domain';
import { PrismaService } from '../prisma/prisma.service.js';

const SELECAO_INSTITUICAO = { id: true, nome: true, tipo: true, ativa: true } as const;
const SELECAO_CATEGORIA = { id: true, nome: true } as const;

/** Catálogo comum a todos os espaços: instituições, categorias e regras. Não é dado financeiro. */
@Injectable()
export class CatalogoRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listarInstituicoesAtivas(): Promise<InstituicaoResposta[]> {
    const instituicoes = await this.prisma.instituicao.findMany({
      where: { ativa: true },
      select: SELECAO_INSTITUICAO,
    });
    return ordenarPorNome(instituicoes);
  }

  buscarInstituicao(instituicaoId: string): Promise<InstituicaoResposta | null> {
    return this.prisma.instituicao.findUnique({
      where: { id: instituicaoId },
      select: SELECAO_INSTITUICAO,
    });
  }

  async listarCategorias(): Promise<CategoriaResposta[]> {
    return ordenarPorNome(await this.prisma.categoria.findMany({ select: SELECAO_CATEGORIA }));
  }

  buscarCategoria(categoriaId: string): Promise<CategoriaResposta | null> {
    return this.prisma.categoria.findUnique({
      where: { id: categoriaId },
      select: SELECAO_CATEGORIA,
    });
  }

  listarRegras(): Promise<RegraEntrada[]> {
    return this.prisma.regraCategorizacao.findMany({
      select: { id: true, categoriaId: true, padraoDescricao: true, ordem: true },
    });
  }
}
