import { Module } from '@nestjs/common';
import { EnvelopeRepository } from './envelope.repository.js';

@Module({
  providers: [EnvelopeRepository],
  exports: [EnvelopeRepository],
})
export class EnvelopesModule {}
