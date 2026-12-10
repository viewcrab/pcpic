/// <reference types="vite/client" />

import type { PicVaultApi } from '../../shared/api'

declare global {
  interface Window {
    api: PicVaultApi
  }
}

export {}
