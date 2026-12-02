import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

/**
 * Gravação atômica em disco: escreve em arquivo temporário no mesmo diretório,
 * força flush físico com `fsyncSync` e substitui o destino com `renameSync`.
 * Evita corrupção em quedas de energia ou falhas de I/O no NTFS.
 */
export function writeFileAtomic(targetPath: string, data: Buffer | Uint8Array): void {
  const dir = path.dirname(targetPath)
  fs.mkdirSync(dir, { recursive: true })

  const tempPath = path.join(
    dir,
    `.${path.basename(targetPath)}.${Date.now()}-${randomUUID().slice(0, 6)}.tmp`
  )

  const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data.buffer, data.byteOffset, data.byteLength)

  const fd = fs.openSync(tempPath, 'w')
  try {
    fs.writeSync(fd, buffer)
    fs.fsyncSync(fd)
  } catch (err) {
    try {
      fs.closeSync(fd)
    } catch {
      // ignora erro de fechamento secundário
    }
    try {
      fs.rmSync(tempPath, { force: true })
    } catch {
      // ignora erro de limpeza
    }
    throw err
  }
  fs.closeSync(fd)

  try {
    fs.renameSync(tempPath, targetPath)
  } catch (err) {
    try {
      fs.rmSync(tempPath, { force: true })
    } catch {
      // ignora erro de limpeza
    }
    throw err
  }
}

/**
 * Move ou copia um arquivo pronto de origem para `targetPath` de forma atômica,
 * garantindo que o arquivo de destino nunca fique parcialmente gravado.
 */
export function moveFileAtomic(sourcePath: string, targetPath: string): void {
  const bytes = fs.readFileSync(sourcePath)
  writeFileAtomic(targetPath, bytes)
}
