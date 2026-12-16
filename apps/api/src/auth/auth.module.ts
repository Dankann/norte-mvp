import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { VALIDADE_TOKEN_HORAS } from '@norte/domain';
import { obterVariavelObrigatoria } from '../comum/ambiente.js';
import { JwtGuard } from '../comum/jwt.guard.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { MeController } from './me.controller.js';
import { SenhaService } from './senha.service.js';
import { UsuarioRepository } from './usuario.repository.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      useFactory: () => ({
        secret: obterVariavelObrigatoria('JWT_SECRET'),
        signOptions: { expiresIn: VALIDADE_TOKEN_HORAS * 60 * 60 },
      }),
    }),
  ],
  controllers: [AuthController, MeController],
  providers: [
    AuthService,
    SenhaService,
    UsuarioRepository,
    { provide: APP_GUARD, useClass: JwtGuard },
  ],
  exports: [AuthService, SenhaService, UsuarioRepository],
})
export class AuthModule {}
