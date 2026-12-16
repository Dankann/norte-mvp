/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MODO?: 'completo' | 'demo';
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
