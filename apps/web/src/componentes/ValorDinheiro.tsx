import { formatarReais } from '@norte/domain';

/**
 * `automatico`: negativo em texto de saída, positivo na cor herdada. `entrada` e `saida` forçam a
 * cor de texto do token, para lançamentos que já trazem o sentido em outro lugar.
 */
export type TomValor = 'automatico' | 'neutro' | 'entrada' | 'saida';

const CLASSES_TOM: Record<Exclude<TomValor, 'automatico'>, string> = {
  neutro: '',
  entrada: 'text-entrada-texto',
  saida: 'text-saida-texto',
};

export interface ValorDinheiroProps {
  centavos: number;
  tom?: TomValor;
  destaque?: boolean;
  className?: string;
}

export function ValorDinheiro({
  centavos,
  tom = 'automatico',
  destaque = false,
  className = '',
}: ValorDinheiroProps) {
  const cor = tom === 'automatico' ? (centavos < 0 ? CLASSES_TOM.saida : '') : CLASSES_TOM[tom];
  // Em destaque o valor pode quebrar a linha, para nunca empurrar a página para os lados em 360 px.
  const tamanho = destaque ? 'text-3xl font-semibold break-words' : 'whitespace-nowrap';
  return (
    <span className={`tabular-nums ${tamanho} ${cor} ${className}`}>{formatarReais(centavos)}</span>
  );
}
