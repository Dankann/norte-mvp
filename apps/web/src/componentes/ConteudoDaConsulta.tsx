import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Carregando } from './Carregando';
import { EstadoErro } from './EstadoErro';

export interface ConteudoDaConsultaProps<T> {
  consulta: UseQueryResult<T>;
  /** Diz se os dados chegaram vazios; nesse caso aparece `estadoVazio`. */
  vazio?: (dados: T) => boolean;
  estadoVazio?: ReactNode;
  rotuloCarregando?: string;
  children: (dados: T) => ReactNode;
}

/** Os três estados de toda tela: carregando, erro com tentar de novo, e vazio ou conteúdo. */
export function ConteudoDaConsulta<T>({
  consulta,
  vazio,
  estadoVazio,
  rotuloCarregando,
  children,
}: ConteudoDaConsultaProps<T>) {
  if (consulta.isPending) {
    return <Carregando rotulo={rotuloCarregando} />;
  }
  if (consulta.isError) {
    return <EstadoErro erro={consulta.error} aoTentarDeNovo={() => void consulta.refetch()} />;
  }
  if (vazio?.(consulta.data) && estadoVazio) {
    return <>{estadoVazio}</>;
  }
  return <>{children(consulta.data)}</>;
}
