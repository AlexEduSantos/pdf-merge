import { app } from 'electron'
import { existsSync } from 'fs'
import { join } from 'path'

const GHOSTSCRIPT_BINARY = process.platform === 'win32' ? 'gswin64c.exe' : 'gs'

/**
 * Retorna o caminho absoluto do binário Ghostscript (`gswin64c.exe` no Windows),
 * compatível tanto com o modo de desenvolvimento (`electron-vite dev`) quanto
 * com o aplicativo empacotado em produção (`process.resourcesPath`).
 */
export function getGhostscriptPath(): string {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'bin', GHOSTSCRIPT_BINARY)
  }

  return join(app.getAppPath(), 'resources', 'bin', GHOSTSCRIPT_BINARY)
}

/**
 * Verifica se o executável do Ghostscript está presente no caminho esperado.
 */
export function hasGhostscriptBinary(): boolean {
  return existsSync(getGhostscriptPath())
}
