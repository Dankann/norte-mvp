import { Module } from '@nestjs/common';
import { AuditoriaRepository } from './auditoria.repository.js';

@Module({
  providers: [AuditoriaRepository],
  exports: [AuditoriaRepository],
})
export class PrivacidadeModule {}
