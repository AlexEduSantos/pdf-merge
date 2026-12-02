import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { getGhostscriptPath, hasGhostscriptBinary } from '../utils/ghostscript'

export interface SanitizeResult {
  sanitizedPath: string
  tempDir: string
}

export class ExportCanceledError extends Error {
  constructor(message = 'Exportação cancelada pelo usuário.') {
    super(message)
    this.name = 'ExportCanceledError'
  }
}

/**
 * Executa o binário Ghostscript (`gswin64c.exe`) via `child_process.spawn` assíncrono,
 * sem bloquear o Event Loop e com suporte a cancelamento via `AbortSignal`.
 */
export function runGhostscript(args: string[], signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new ExportCanceledError())
  }

  if (!hasGhostscriptBinary()) {
    const expectedPath = getGhostscriptPath()
    return Promise.reject(
      new Error(
        `Binário do Ghostscript não encontrado em: ${expectedPath}. ` +
          'Adicione gswin64c.exe e gsdll64.dll em resources/bin/.'
      )
    )
  }

  const gsPath = getGhostscriptPath()

  return new Promise<void>((resolve, reject) => {
    const child = spawn(gsPath, args, {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    })

    let stderrText = ''
    let settled = false

    const finish = (err?: Error): void => {
      if (settled) return
      settled = true
      if (signal) {
        signal.removeEventListener('abort', onAbort)
      }
      if (err) reject(err)
      else resolve()
    }

    const onAbort = (): void => {
      try {
        child.kill('SIGTERM')
      } catch {
        // Processo já encerrado
      }
      finish(new ExportCanceledError())
    }

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true })
    }

    child.stderr?.on('data', (chunk: Buffer) => {
      if (stderrText.length < 4096) {
        stderrText += chunk.toString('utf-8')
      }
    })

    child.on('error', (error) => {
      finish(error)
    })

    child.on('close', (code) => {
      if (signal?.aborted) {
        finish(new ExportCanceledError())
        return
      }
      if (code === 0) {
        finish()
      } else {
        finish(
          new Error(
            `Ghostscript finalizou com código ${String(code)}${stderrText ? `: ${stderrText.trim()}` : ''}`
          )
        )
      }
    })
  })
}

/**
 * Etapa 1 — Sanitização e Achatamento (Ghostscript Pre-pass):
 * Normaliza PDFs assinados digitalmente, criptografados com restrições de permissão
 * ou com camadas complexas em um arquivo temporário em `os.tmpdir()`.
 */
export async function sanitizePdf(
  inputPath: string,
  workDir?: string,
  signal?: AbortSignal
): Promise<SanitizeResult> {
  if (signal?.aborted) {
    throw new ExportCanceledError()
  }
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

  await runGhostscript(args, signal)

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
