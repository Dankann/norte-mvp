import { FUSO_HORARIO } from '@norte/domain';
import { INSTITUICAO_EXEMPLO } from '@norte/fixtures';

export function App() {
  return (
    <main className="p-4 font-sans">
      <h1 className="text-xl font-semibold">Norte</h1>
      <p className="text-sm">
        {INSTITUICAO_EXEMPLO.nome} ({FUSO_HORARIO})
      </p>
    </main>
  );
}
