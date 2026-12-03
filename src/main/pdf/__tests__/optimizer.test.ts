import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  buildCompactGhostscriptArgs,
  COMPACT_PRESETS,
  MAX_COMPACT_PDF_BYTES,
  optimizePdfUnderSizeLimit
} from '../optimizer'
import { ExportCanceledError } from '../sanitizer'

function extractOutputFileArg(args: string[]): string {
  const flag = args.find((a) => a.startsWith('-sOutputFile='))
  if (!flag) {
    throw new Error('Argumento -sOutputFile ausente')
  }
  return flag.slice('-sOutputFile='.length)
}

describe('optimizer - perfil de alta compressão (<= 15 MB)', () => {
  let workDir: string
  let inputPath: string
  let outputPath: string

  beforeEach(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'boletim-opt-test-'))
    inputPath = path.join(workDir, 'composed-raw.pdf')
    outputPath = path.join(workDir, 'optimized-final.pdf')
    fs.writeFileSync(inputPath, Buffer.alloc(4096, 0x25))
  })

  afterEach(() => {
    fs.rmSync(workDir, { recursive: true, force: true })
  })

  it('define limite exato de 15 MB e monta argumentos Ghostscript com downsampling e JPEGQ', () => {
    expect(MAX_COMPACT_PDF_BYTES).toBe(15 * 1024 * 1024)
    const args = buildCompactGhostscriptArgs(inputPath, outputPath, COMPACT_PRESETS[0])
    expect(args).toContain('-sDEVICE=pdfwrite')
    expect(args).toContain('-dDetectDuplicateImages=true')
    expect(args).toContain(`-dColorImageResolution=${COMPACT_PRESETS[0].colorDpi}`)
    expect(args).toContain(`-dJPEGQ=${COMPACT_PRESETS[0].jpegQuality}`)
    expect(args).toContain(`-sOutputFile=${outputPath}`)
  })

  it('conclui na primeira passada quando o resultado já fica dentro do limite', async () => {
    const result = await optimizePdfUnderSizeLimit(inputPath, outputPath, {
      maxBytes: 1024,
      runner: async (args) => {
        const out = extractOutputFileArg(args)
        fs.writeFileSync(out, Buffer.alloc(600))
      }
    })

    expect(result.passesRun).toBe(1)
    expect(result.finalBytes).toBe(600)
    expect(result.presetUsed.id).toBe(COMPACT_PRESETS[0].id)
    expect(fs.existsSync(outputPath)).toBe(true)
    expect(fs.statSync(outputPath).size).toBe(600)
  })

  it('escala progressivamente os presets até ficar abaixo do limite e limpa temporários', async () => {
    const simulatedSizes = [2500, 1800, 950]
    const seenPasses: number[] = []
    let callIndex = 0

    const result = await optimizePdfUnderSizeLimit(inputPath, outputPath, {
      maxBytes: 1000,
      onProgress: (pass) => seenPasses.push(pass),
      runner: async (args) => {
        const out = extractOutputFileArg(args)
        const bytes = simulatedSizes[callIndex] ?? 950
        callIndex += 1
        fs.writeFileSync(out, Buffer.alloc(bytes))
      }
    })

    expect(result.passesRun).toBe(3)
    expect(result.finalBytes).toBe(950)
    expect(result.presetUsed.id).toBe(COMPACT_PRESETS[2].id)
    expect(seenPasses).toEqual([1, 2, 3])
    expect(fs.statSync(outputPath).size).toBe(950)

    const leftovers = fs.readdirSync(workDir).filter((f) => f.includes('.pass-'))
    expect(leftovers).toHaveLength(0)
  })

  it('lança erro explícito se mesmo no nível máximo exceder o limite configurado', async () => {
    await expect(
      optimizePdfUnderSizeLimit(inputPath, outputPath, {
        maxBytes: 500,
        runner: async (args) => {
          const out = extractOutputFileArg(args)
          fs.writeFileSync(out, Buffer.alloc(900))
        }
      })
    ).rejects.toThrow(/Não foi possível compactar/i)

    expect(fs.existsSync(outputPath)).toBe(false)
    const leftovers = fs.readdirSync(workDir).filter((f) => f.includes('.pass-'))
    expect(leftovers).toHaveLength(0)
  })

  it('interrompe imediatamente com ExportCanceledError quando AbortSignal é acionado', async () => {
    const controller = new AbortController()
    controller.abort()

    await expect(
      optimizePdfUnderSizeLimit(inputPath, outputPath, {
        maxBytes: 1024,
        signal: controller.signal,
        runner: async () => {
          throw new Error('não deveria executar runner quando abortado')
        }
      })
    ).rejects.toBeInstanceOf(ExportCanceledError)
  })
})
