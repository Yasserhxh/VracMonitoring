/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BRIDGE_BASE_URL?: string
  readonly VITE_SIGNALR_HUB_URL?: string
  readonly VITE_USE_MOCK_DATA?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
