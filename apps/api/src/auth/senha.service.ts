import { Injectable } from '@nestjs/common';
import { argon2id, hash, verify } from 'argon2';

/** Hash de senha com Argon2id (ADR-07). */
@Injectable()
export class SenhaService {
  gerarHash(senha: string): Promise<string> {
    return hash(senha, { type: argon2id });
  }

  async conferir(senhaHash: string, senha: string): Promise<boolean> {
    try {
      return await verify(senhaHash, senha);
    } catch {
      return false;
    }
  }
}
