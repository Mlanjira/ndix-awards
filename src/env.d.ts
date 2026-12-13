/// <reference types="vite/client" />

// Public (browser-safe) config only. Secrets such as APPWRITE_API_KEY are read
// from process.env on the server and must never get a VITE_ prefix.
interface ImportMetaEnv {
  readonly VITE_APPWRITE_ENDPOINT?: string;
  readonly VITE_APPWRITE_PROJECT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
