import { BoletimIpcApi } from '@shared/types'

declare global {
  interface Window {
    boletimApi: BoletimIpcApi
  }
}
