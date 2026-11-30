import { existsSync, readFileSync } from 'fs'
import { basename } from 'path'
import { PDFDocument } from 'pdf-lib'
import type { ImportedPdfInfo } from '@shared/types'
import { cleanupTempDir, sanitizePdf } from '../pdf/sanitizer'
import { hasGhostscriptBinary } from './ghostscript'

/**
 * Converte o nome de arquivo PDF em título legível inicial:
 * Ex: `Lei_Complementar_113-2022.pdf` -> `"Lei Complementar 113 2022"`
 * Ex: `Lei_01.pdf` -> `"Lei 01"`
 */
export function sanitizeFileNameToTitle(fileName: string): string {
  const withoutExt = fileName.replace(/\.pdf$/i, '')
  return withoutExt.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
}

/**
 * Lê um arquivo PDF local para extrair a contagem de páginas e o título sanitizado.
 * Caso o `pdf-lib` falhe por criptografia/assinatura e o Ghostscript esteja disponível,
 * tenta normalizar em pasta temporária antes de contar as páginas.
 */
export async function inspectPdfFile(filePath: string): Promise<ImportedPdfInfo> {
  if (!existsSync(filePath)) {
    throw new Error(`Arquivo não encontrado: ${filePath}`)
  }

  const fileName = basename(filePath)
  const sanitizedTitle = sanitizeFileNameToTitle(fileName) || fileName

  let pageCount: number
  try {
    const bytes = readFileSync(filePath)
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
    pageCount = Math.max(1, doc.getPageCount())
  } catch (err) {
    if (hasGhostscriptBinary()) {
      const { sanitizedPath, tempDir } = await sanitizePdf(filePath)
      try {
        const bytes = readFileSync(sanitizedPath)
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
        pageCount = Math.max(1, doc.getPageCount())
      } finally {
        cleanupTempDir(tempDir)
      }
    } else {
      throw err
    }
  }

  return {
    filePath,
    fileName,
    sanitizedTitle,
    pageCount
  }
}
