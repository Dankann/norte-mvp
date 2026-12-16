import { FUSO_HORARIO } from '@norte/domain';
import { INSTITUICOES } from '@norte/fixtures';

export function App() {
  return (
    <main className="p-4 font-sans">
      <h1 className="text-xl font-semibold">Norte</h1>
      <p className="text-sm">
        {INSTITUICOES.length} instituições ({FUSO_HORARIO})
      </p>
    </main>
  );
}
