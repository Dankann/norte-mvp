const TRACOS = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  fechar: 'M6 6l12 12M18 6L6 18',
  sino: 'M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 10-12 0v3.2a2 2 0 01-.6 1.4L4 17h5m6 0a3 3 0 11-6 0m6 0H9',
  sair: 'M15 12H3m0 0l4-4m-4 4l4 4m6-11h5a1 1 0 011 1v12a1 1 0 01-1 1h-5',
  informacao: 'M12 8h.01M11 12h1v4h1m-1 5a9 9 0 110-18 9 9 0 010 18z',
  atencao:
    'M12 9v4m0 4h.01M10.3 3.9L2.4 17.5A2 2 0 004.1 20.5h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
  sucesso: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
  erro: 'M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
} as const;

export type NomeIcone = keyof typeof TRACOS;

interface IconeProps {
  nome: NomeIcone;
  className?: string;
}

/** Ícone decorativo em SVG. Quem o usa sozinho num botão dá o `aria-label` ao botão. */
export function Icone({ nome, className = 'size-5' }: IconeProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={TRACOS[nome]} />
    </svg>
  );
}
