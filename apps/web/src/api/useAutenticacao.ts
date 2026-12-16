import type { CadastroRequisicao, LoginRequisicao, MeResposta, TokenResposta } from '@norte/domain';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { requisitar } from './cliente';
import { chaves } from './consultas';
import { apagarToken, salvarToken, useToken } from './sessao';

/** Guarda o token novo e descarta o cache da sessão anterior. */
export function iniciarSessao(queryClient: QueryClient, { token }: TokenResposta): void {
  queryClient.clear();
  salvarToken(token);
}

/** `POST /auth/login` */
export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (corpo: LoginRequisicao) =>
      requisitar<TokenResposta>('/auth/login', { metodo: 'POST', corpo }),
    onSuccess: (resposta) => iniciarSessao(queryClient, resposta),
  });
}

/** `POST /auth/cadastro` */
export function useCadastro() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (corpo: CadastroRequisicao) =>
      requisitar<TokenResposta>('/auth/cadastro', { metodo: 'POST', corpo }),
    onSuccess: (resposta) => iniciarSessao(queryClient, resposta),
  });
}

/** `GET /me`: usuário, espaço e plano. Só consulta quando há token. */
export function useMe() {
  const token = useToken();
  return useQuery({
    queryKey: chaves.me,
    queryFn: () => requisitar<MeResposta>('/me'),
    enabled: token !== null,
  });
}

/** Apaga o token e o cache. O guarda de rota leva para o login. */
export function useSair(): () => void {
  const queryClient = useQueryClient();
  return useCallback(() => {
    apagarToken();
    queryClient.clear();
  }, [queryClient]);
}
