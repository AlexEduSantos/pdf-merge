import path from 'node:path'

export type AllowedFileExtension = '.pdf' | '.bo' | '.json'

/**
 * Valida se o caminho informado possui uma das extensões permitidas (case-insensitive)
 * e não contém bytes nulos, prevenindo acessos indevidos via IPC.
 */
export function hasAllowedExtension(
  filePath: string,
  allowedExtensions: readonly AllowedFileExtension[]
): boolean {
  if (typeof filePath !== 'string' || filePath.trim().length === 0 || filePath.includes('\0')) {
    return false
  }
  const ext = path.extname(filePath).toLowerCase() as AllowedFileExtension
  return allowedExtensions.includes(ext)
}

/**
 * Lança erro explícito caso o caminho não atenda às extensões permitidas.
 */
export function assertAllowedExtension(
  filePath: string,
  allowedExtensions: readonly AllowedFileExtension[]
): void {
  if (!hasAllowedExtension(filePath, allowedExtensions)) {
    throw new Error(
      `Extensão de arquivo não permitida para "${filePath}". Esperado: ${allowedExtensions.join(', ')}`
    )
  }
}
