import { formatarReais } from '@norte/domain';
import { Bar, BarChart, Tooltip, XAxis, YAxis } from 'recharts';
import { Cartao } from '../../componentes/Cartao';
import { ValorDinheiro } from '../../componentes/ValorDinheiro';

export interface LinhaSaldo {
  chave: string;
  rotulo: string;
  saldoCentavos: number;
  /** Variável CSS de um token de cor, para o gráfico. */
  corGrafico: string;
  /** Classe do mesmo token, para o marcador da tabela. */
  corMarcador: string;
}

export interface QuebraDeSaldosProps {
  titulo: string;
  rotuloColuna: string;
  linhas: readonly LinhaSaldo[];
}

const ALTURA_GRAFICO: Record<number, string> = {
  1: 'h-24',
  2: 'h-32',
  3: 'h-40',
};

/** Gráfico de barras com a mesma informação em tabela ao lado. */
export function QuebraDeSaldos({ titulo, rotuloColuna, linhas }: QuebraDeSaldosProps) {
  const dados = linhas.map((linha) => ({
    rotulo: linha.rotulo,
    saldoCentavos: linha.saldoCentavos,
    fill: linha.corGrafico,
  }));

  return (
    <Cartao titulo={titulo}>
      <div className="grid gap-4 md:grid-cols-2 md:items-center xl:grid-cols-1">
        {/* A tabela junto do gráfico traz os mesmos números para leitor de tela e teclado. */}
        <div aria-hidden="true" className="min-w-0">
          <BarChart
            responsive
            layout="vertical"
            data={dados}
            accessibilityLayer={false}
            margin={{ top: 0, right: 8, bottom: 0, left: 0 }}
            className={`w-full ${ALTURA_GRAFICO[linhas.length] ?? 'h-48'}`}
          >
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="rotulo"
              width={112}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--color-slate-600)', fontSize: 12 }}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-slate-100)' }}
              formatter={(valor) => [formatarReais(Number(valor)), 'Saldo']}
            />
            <Bar dataKey="saldoCentavos" radius={4} barSize={16} isAnimationActive={false} />
          </BarChart>
        </div>
        <table className="w-full text-sm">
          <caption className="sr-only">{titulo}</caption>
          <thead>
            <tr className="border-b border-slate-200 text-left text-slate-600">
              <th scope="col" className="py-2 font-medium">
                {rotuloColuna}
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Saldo
              </th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha) => (
              <tr key={linha.chave} className="border-b border-slate-100 last:border-0">
                <th scope="row" className="py-2 text-left font-normal text-slate-800">
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={`size-2.5 shrink-0 rounded-sm ${linha.corMarcador}`}
                    />
                    {linha.rotulo}
                  </span>
                </th>
                <td className="py-2 text-right">
                  <ValorDinheiro centavos={linha.saldoCentavos} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Cartao>
  );
}
