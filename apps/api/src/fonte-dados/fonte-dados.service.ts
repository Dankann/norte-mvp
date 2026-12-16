import { Injectable } from '@nestjs/common';
import { FUSO_HORARIO } from '@norte/domain';
import { INSTITUICOES } from '@norte/fixtures';

@Injectable()
export class FonteDadosService {
  descreverCarga(): string {
    return `${INSTITUICOES.length} instituições (${FUSO_HORARIO})`;
  }
}
