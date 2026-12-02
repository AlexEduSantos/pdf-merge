import type { ExportProfile } from '@shared/types'
import { runGhostscript } from './sanitizer'

/**
 * Etapa 3 — Otimização Final (Ghostscript Post-pass):
 * Aplica compressão de imagens conforme o perfil escolhido:
 * - `web`: `/ebook` (~150 DPI com downsampling bicúbico)
 * - `print`: `/printer` (300 DPI alta qualidade)
 * Mantém fontes e brasões vetoriais nítidos.
 */
export async function optimizePdfForProfile(
  inputPath: string,
  outputPath: string,
  profile: ExportProfile,
  signal?: AbortSignal
): Promise<void> {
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
