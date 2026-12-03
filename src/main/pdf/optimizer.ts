import { existsSync, renameSync, rmSync, statSync } from 'node:fs'
import type { ExportProfile } from '@shared/types'
import { ExportCanceledError, runGhostscript } from './sanitizer'

/**
 * Limite máximo rígido (15 MB) para o perfil de alta compressão (`compact`).
 */
export const MAX_COMPACT_PDF_BYTES = 15 * 1024 * 1024

export interface CompactPreset {
  id: string
  label: string
  pdfSettings: '/ebook' | '/screen'
  colorDpi: number
  grayDpi: number
  monoDpi: number
  jpegQuality: number
}

/**
 * Escada progressiva de compressão via Ghostscript para o perfil `compact` (<= 15 MB).
 * Começa com qualidade equilibrada (130 DPI) e intensifica somente se o arquivo exceder o limite.
 */
export const COMPACT_PRESETS: readonly CompactPreset[] = [
  {
    id: 'balanced-130',
    label: 'Alta compressão (130 DPI)',
    pdfSettings: '/ebook',
    colorDpi: 130,
    grayDpi: 130,
    monoDpi: 200,
    jpegQuality: 72
  },
  {
    id: 'strong-100',
    label: 'Compressão reforçada (100 DPI)',
    pdfSettings: '/screen',
    colorDpi: 100,
    grayDpi: 100,
    monoDpi: 150,
    jpegQuality: 58
  },
  {
    id: 'aggressive-80',
    label: 'Compressão agressiva (80 DPI)',
    pdfSettings: '/screen',
    colorDpi: 80,
    grayDpi: 80,
    monoDpi: 120,
    jpegQuality: 45
  },
  {
    id: 'maximum-65',
    label: 'Compressão máxima (65 DPI)',
    pdfSettings: '/screen',
    colorDpi: 65,
    grayDpi: 65,
    monoDpi: 100,
    jpegQuality: 32
  },
  {
    id: 'extreme-50',
    label: 'Compressão extrema (50 DPI)',
    pdfSettings: '/screen',
    colorDpi: 50,
    grayDpi: 50,
    monoDpi: 85,
    jpegQuality: 22
  }
] as const

export function buildCompactGhostscriptArgs(
  inputPath: string,
  outputPath: string,
  preset: CompactPreset
): string[] {
  return [
    '-dNOPAUSE',
    '-dBATCH',
    '-dSAFER',
    '-dQUIET',
    '-sDEVICE=pdfwrite',
    '-dCompatibilityLevel=1.4',
    `-dPDFSETTINGS=${preset.pdfSettings}`,
    '-dDetectDuplicateImages=true',
    '-dCompressFonts=true',
    '-dSubsetFonts=true',
    '-dDownsampleColorImages=true',
    '-dColorImageDownsampleType=/Bicubic',
    '-dColorImageDownsampleThreshold=1.0',
    `-dColorImageResolution=${preset.colorDpi}`,
    '-dDownsampleGrayImages=true',
    '-dGrayImageDownsampleType=/Bicubic',
    '-dGrayImageDownsampleThreshold=1.0',
    `-dGrayImageResolution=${preset.grayDpi}`,
    '-dDownsampleMonoImages=true',
    '-dMonoImageDownsampleType=/Subsample',
    '-dMonoImageDownsampleThreshold=1.0',
    `-dMonoImageResolution=${preset.monoDpi}`,
    '-dAutoFilterColorImages=false',
    '-dColorImageFilter=/DCTEncode',
    '-dAutoFilterGrayImages=false',
    '-dGrayImageFilter=/DCTEncode',
    `-dJPEGQ=${preset.jpegQuality}`,
    `-sOutputFile=${outputPath}`,
    inputPath
  ]
}

export function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`
}

export interface CompactOptimizeOptions {
  maxBytes?: number
  signal?: AbortSignal
  onProgress?: (passIndex: number, totalPasses: number, presetLabel: string) => void
  /** Injeção para testes unitários sem depender do binário Ghostscript */
  runner?: (args: string[], signal?: AbortSignal) => Promise<void>
}

export interface CompactOptimizeResult {
  finalBytes: number
  presetUsed: CompactPreset
  passesRun: number
}

/**
 * Executa compressão progressiva via Ghostscript até garantir tamanho <= `maxBytes` (padrão: 15 MB).
 * Caso mesmo no nível máximo o arquivo permaneça acima do limite, lança erro explícito para nunca
 * violar a garantia de tamanho.
 */
export async function optimizePdfUnderSizeLimit(
  inputPath: string,
  outputPath: string,
  options?: CompactOptimizeOptions
): Promise<CompactOptimizeResult> {
  const maxBytes = options?.maxBytes ?? MAX_COMPACT_PDF_BYTES
  const runner = options?.runner ?? runGhostscript
  const createdTempFiles: string[] = []
  let smallestBytes = Number.POSITIVE_INFINITY

  try {
    for (let i = 0; i < COMPACT_PRESETS.length; i++) {
      if (options?.signal?.aborted) {
        throw new ExportCanceledError()
      }

      const preset = COMPACT_PRESETS[i]
      options?.onProgress?.(i + 1, COMPACT_PRESETS.length, preset.label)

      const candidatePath = `${outputPath}.pass-${i}.pdf`
      createdTempFiles.push(candidatePath)

      const args = buildCompactGhostscriptArgs(inputPath, candidatePath, preset)
      await runner(args, options?.signal)

      if (options?.signal?.aborted) {
        throw new ExportCanceledError()
      }

      if (!existsSync(candidatePath)) {
        throw new Error(`Ghostscript não produziu o arquivo compactado no nível ${preset.label}.`)
      }

      const candidateBytes = statSync(candidatePath).size
      if (candidateBytes < smallestBytes) {
        smallestBytes = candidateBytes
      }

      if (candidateBytes <= maxBytes) {
        if (existsSync(outputPath)) {
          rmSync(outputPath, { force: true })
        }
        renameSync(candidatePath, outputPath)
        return {
          finalBytes: candidateBytes,
          presetUsed: preset,
          passesRun: i + 1
        }
      }
    }

    const limitLabel = formatMegabytes(maxBytes)
    const smallestLabel = Number.isFinite(smallestBytes) ? formatMegabytes(smallestBytes) : 'desconhecido'
    throw new Error(
      `Não foi possível compactar o Boletim Oficial abaixo de ${limitLabel} (menor tamanho obtido: ${smallestLabel}). Considere dividir a edição ou substituir anexos muito pesados.`
    )
  } finally {
    for (const tmp of createdTempFiles) {
      if (tmp !== outputPath && existsSync(tmp)) {
        try {
          rmSync(tmp, { force: true })
        } catch {
          // ignora falha de limpeza temporária
        }
      }
    }
  }
}

/**
 * Etapa 3 — Otimização Final (Ghostscript Post-pass):
 * Aplica compressão de imagens conforme o perfil escolhido:
 * - `web`: `/ebook` (~150 DPI com downsampling bicúbico)
 * - `print`: `/printer` (300 DPI alta qualidade)
 * - `compact`: Alta compressão progressiva garantindo arquivo final <= 15 MB
 * Mantém fontes e brasões vetoriais nítidos.
 */
export async function optimizePdfForProfile(
  inputPath: string,
  outputPath: string,
  profile: ExportProfile,
  signal?: AbortSignal,
  onCompactProgress?: (passIndex: number, totalPasses: number, presetLabel: string) => void
): Promise<void> {
  if (profile === 'compact') {
    await optimizePdfUnderSizeLimit(inputPath, outputPath, {
      maxBytes: MAX_COMPACT_PDF_BYTES,
      signal,
      onProgress: onCompactProgress
    })
    return
  }

  const pdfSettings = profile === 'web' ? '/ebook' : '/printer'

  const args = [
    '-dNOPAUSE',
    '-dBATCH',
    '-dSAFER',
    '-dQUIET',
    '-sDEVICE=pdfwrite',
    '-dCompatibilityLevel=1.4',
    `-dPDFSETTINGS=${pdfSettings}`,
    `-sOutputFile=${outputPath}`,
    inputPath
  ]

  await runGhostscript(args, signal)
}
