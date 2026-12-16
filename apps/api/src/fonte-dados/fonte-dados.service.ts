import { Injectable } from '@nestjs/common';
import { FUSO_HORARIO } from '@norte/domain';
import { INSTITUICAO_EXEMPLO } from '@norte/fixtures';

@Injectable()
export class FonteDadosService {
  descreverCarga(): string {
    return `${INSTITUICAO_EXEMPLO.nome} (${FUSO_HORARIO})`;
  }
}
