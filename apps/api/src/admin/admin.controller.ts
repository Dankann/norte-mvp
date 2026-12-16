import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  CategoriaResposta,
  InstituicaoResposta,
  MetricasResposta,
  Paginado,
  RegraCategorizacaoResposta,
  UsuarioAdminResposta,
} from '@norte/domain';
import { RotaAdmin } from '../comum/acesso.decorator.js';
import { ConsultaPaginadaDto } from '../comum/dto/consulta-paginada.dto.js';
import { IdParamDto } from '../comum/dto/id-param.dto.js';
import { AdminService } from './admin.service.js';
import { AlterarInstituicaoDto } from './dto/alterar-instituicao.dto.js';
import { AlterarUsuarioDto } from './dto/alterar-usuario.dto.js';
import { CategoriaDto } from './dto/categoria.dto.js';
import { CriarInstituicaoDto } from './dto/criar-instituicao.dto.js';
import { CriarRegraDto } from './dto/criar-regra.dto.js';

@ApiTags('admin')
@RotaAdmin()
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('instituicoes')
  listarInstituicoes(): Promise<InstituicaoResposta[]> {
    return this.admin.listarInstituicoes();
  }

  @Post('instituicoes')
  @HttpCode(HttpStatus.CREATED)
  criarInstituicao(@Body() dados: CriarInstituicaoDto): Promise<InstituicaoResposta> {
    return this.admin.criarInstituicao(dados);
  }

  @Patch('instituicoes/:id')
  alterarInstituicao(
    @Param() { id }: IdParamDto,
    @Body() dados: AlterarInstituicaoDto,
  ): Promise<InstituicaoResposta> {
    return this.admin.alterarInstituicao(id, dados);
  }

  @Get('categorias')
  listarCategorias(): Promise<CategoriaResposta[]> {
    return this.admin.listarCategorias();
  }

  @Post('categorias')
  @HttpCode(HttpStatus.CREATED)
  criarCategoria(@Body() { nome }: CategoriaDto): Promise<CategoriaResposta> {
    return this.admin.criarCategoria(nome);
  }

  @Patch('categorias/:id')
  alterarCategoria(
    @Param() { id }: IdParamDto,
    @Body() { nome }: CategoriaDto,
  ): Promise<CategoriaResposta> {
    return this.admin.alterarCategoria(id, nome);
  }

  @Get('regras-categorizacao')
  listarRegras(): Promise<RegraCategorizacaoResposta[]> {
    return this.admin.listarRegras();
  }

  @Post('regras-categorizacao')
  @HttpCode(HttpStatus.CREATED)
  criarRegra(@Body() dados: CriarRegraDto): Promise<RegraCategorizacaoResposta> {
    return this.admin.criarRegra(dados);
  }

  @Delete('regras-categorizacao/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async apagarRegra(@Param() { id }: IdParamDto): Promise<void> {
    await this.admin.apagarRegra(id);
  }

  @Get('usuarios')
  listarUsuarios(@Query() consulta: ConsultaPaginadaDto): Promise<Paginado<UsuarioAdminResposta>> {
    return this.admin.listarUsuarios(consulta);
  }

  @Patch('usuarios/:id')
  alterarUsuario(
    @Param() { id }: IdParamDto,
    @Body() alteracao: AlterarUsuarioDto,
  ): Promise<UsuarioAdminResposta> {
    return this.admin.alterarUsuario(id, alteracao);
  }

  @Get('metricas')
  obterMetricas(): Promise<MetricasResposta> {
    return this.admin.obterMetricas();
  }
}
