import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { PDFDocument } from 'pdf-lib'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { inspectPdfFile, sanitizeFileNameToTitle } from '../fileSanitizer'

describe('fileSanitizer', () => {
  let tempDir: string
  let samplePdfPath: string

  beforeAll(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'boletim-sanitize-test-'))
    const doc = await PDFDocument.create()
    doc.addPage([595.28, 841.89])
    doc.addPage([595.28, 841.89])
    doc.addPage([595.28, 841.89])
    samplePdfPath = join(tempDir, 'Lei_Complementar_113-2022.pdf')
    writeFileSync(samplePdfPath, await doc.save())
  })

  afterAll(() => {
    rmSync(tempDir, { recursive: true, force: true })
  })

  it('sanitiza nomes de arquivo removendo extensão, underscores e hifens', () => {
    expect(sanitizeFileNameToTitle('Lei_Complementar_113-2026_FINAL.pdf')).toBe(
      'Lei Complementar 113 2026 FINAL'
    )
    expect(sanitizeFileNameToTitle('Lei_Complementar_113-2022.pdf')).toBe(
      'Lei Complementar 113 2022'
    )
    expect(sanitizeFileNameToTitle('Lei_01.pdf')).toBe('Lei 01')
    expect(sanitizeFileNameToTitle('decreto--12__2026.PDF')).toBe('decreto 12 2026')
  })

  it('inspeciona PDF local retornando pageCount e sanitizedTitle', async () => {
    const info = await inspectPdfFile(samplePdfPath)
    expect(info.fileName).toBe('Lei_Complementar_113-2022.pdf')
    expect(info.sanitizedTitle).toBe('Lei Complementar 113 2022')
    expect(info.pageCount).toBe(3)
    expect(info.filePath).toBe(samplePdfPath)
  })
})
