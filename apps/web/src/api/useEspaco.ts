import type {
  AceitarConviteRequisicao,
  ConviteResposta,
  CriarConviteRequisicao,
  EspacoResposta,
  TokenResposta,
} from '@norte/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { requisitar } from './cliente';
import { chaves } from './consultas';
import { iniciarSessao } from './useAutenticacao';

/** `GET /espaco`: membros e convites. */
export function useEspaco() {
  return useQuery({
    queryKey: chaves.espaco,
    queryFn: () => requisitar<EspacoResposta>('/espaco'),
  });
}

/** `POST /espaco/convites`. A resposta traz o token para montar o link do convite. */
export function useConvidar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (corpo: CriarConviteRequisicao) =>
      requisitar<ConviteResposta>('/espaco/convites', { metodo: 'POST', corpo }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: chaves.espaco }),
        queryClient.invalidateQueries({ queryKey: chaves.auditoria }),
      ]),
  });
}

/** `DELETE /espaco/membros/{usuarioId}`. As conexões do membro são revogadas, então tudo muda. */
export function useRemoverMembro() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (usuarioId: string) =>
      requisitar<void>(`/espaco/membros/${encodeURIComponent(usuarioId)}`, { metodo: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

/**
 * `POST /convites/{token}/aceitar`. Quem não tem conta envia `{ nome, senha }`; quem já entrou envia
 * corpo vazio e o próprio token. A resposta é um token novo, já no espaço do convite.
 */
export function useAceitarConvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ token, corpo }: { token: string; corpo: AceitarConviteRequisicao }) =>
      requisitar<TokenResposta>(`/convites/${encodeURIComponent(token)}/aceitar`, {
        metodo: 'POST',
        corpo,
      }),
    onSuccess: (resposta) => iniciarSessao(queryClient, resposta),
  });
}
