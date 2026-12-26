/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
  /** optional soft gate: when set, the studio's sign-up form asks for this code */
  readonly VITE_SIGNUP_CODE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
