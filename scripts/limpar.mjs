import { rmSync } from 'node:fs';

for (const alvo of process.argv.slice(2)) {
  rmSync(alvo, { recursive: true, force: true });
}
