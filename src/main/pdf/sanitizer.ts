import { execFile } from 'child_process'
import { existsSync, mkdirSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { basename, join } from 'path'
import { promisify } from 'util'
import { randomUUID } from 'crypto'
import { getGhostscriptPath, hasGhostscriptBinary } from '../utils/ghostscript'

const execFileAsync = promisify(execFile)

export interface SanitizeResult {
  sanitizedPath: string
  tempDir: string
}

/**
 * Executa o binário Ghostscript (`gswin64c.exe`) com os argumentos fornecidos.
 */
export async function runGhostscript(args: string[]): Promise<void> {
  if (!hasGhostscriptBinary()) {
    const expectedPath = getGhostscriptPath()
    throw new Error(
      `Binário do Ghostscript não encontrado em: ${expectedPath}. ` +
        'Adicione gswin64c.exe e gsdll64.dll em resources/bin/.'
    )
  }

  const gsPath = getGhostscriptPath()
  await execFileAsync(gsPath, args, {
    windowsHide: true,
    maxBuffer: 10 * 1024 * 1024
  })
}

/**
 * Etapa 1 — Sanitização e Achatamento (Ghostscript Pre-pass):
 * Normaliza PDFs assinados digitalmente, criptografados com restrições de permissão
 * ou com camadas complexas em um arquivo temporário em `os.tmpdir()`.
 */
export async function sanitizePdf(inputPath: string, workDir?: string): Promise<SanitizeResult> {
  if (!existsSync(inputPath)) {
    throw new Error(`Arquivo PDF de entrada não encontrado: ${inputPath}`)
  }

  const tempDir = workDir ?? join(tmpdir(), `boletim-sanitize-${randomUUID()}`)
  mkdirSync(tempDir, { recursive: true })

  const safeName = basename(inputPath, '.pdf').replace(/[^a-zA-Z0-9_-]/g, '_')
  const sanitizedPath = join(tempDir, `${safeName}-${randomUUID().slice(0, 8)}.pdf`)

  const args = [
    '-dNOPAUSE',
    '-dBATCH',
    '-dSAFER',
    '-dQUIET',
    '-dShowAnnots=true',
    '-dPrinted=false',
    '-sDEVICE=pdfwrite',
    '-dCompatibilityLevel=1.4',
    `-sOutputFile=${sanitizedPath}`,
    inputPath
  ]

  await runGhostscript(args)

  if (!existsSync(sanitizedPath)) {
    throw new Error(`Ghostscript não gerou o arquivo sanitizado para: ${inputPath}`)
  }

  return { sanitizedPath, tempDir }
}

/**
 * Remove com segurança um diretório temporário criado durante a sanitização.
 */
export function cleanupTempDir(tempDir: string): void {
  if (existsSync(tempDir)) {
    rmSync(tempDir, { recursive: true, force: true })
  }
}
