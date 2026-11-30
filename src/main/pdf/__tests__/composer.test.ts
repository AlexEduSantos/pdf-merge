import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { PDFDocument } from 'pdf-lib'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { DocumentItem, EditionMetadata } from '@shared/types'
import { composeBoletimPdf } from '../composer'
import { PAGE_HEIGHT, PAGE_WIDTH } from '../geometry'

describe('composer - composeBoletimPdf', () => {
  let tempDir: string
  let portraitPdfPath: string
  let landscapePdfPath: string

  beforeAll(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'boletim-composer-test-'))

    const portraitDoc = await PDFDocument.create()
    const portraitPage = portraitDoc.addPage([595.28, 841.89])
    portraitPage.drawText('Conteudo Ato Retrato', { x: 50, y: 700, size: 12 })
    portraitPdfPath = join(tempDir, 'ato-retrato.pdf')
    writeFileSync(portraitPdfPath, await portraitDoc.save())

    const landscapeDoc = await PDFDocument.create()
    const landscapePage = landscapeDoc.addPage([841.89, 595.28])
    landscapePage.drawText('Conteudo Ato Paisagem', { x: 50, y: 500, size: 12 })
    landscapePdfPath = join(tempDir, 'ato-paisagem.pdf')
    writeFileSync(landscapePdfPath, await landscapeDoc.save())
  })

  afterAll(() => {
    rmSync(tempDir, { recursive: true, force: true })
  })

  it('compõe Capa + Sumário + Atos (Retrato e Paisagem) em A4 Retrato', async () => {
    const metadata: EditionMetadata = {
      editionNumber: '2001',
      publicationDate: '2026-11-28',
      formattedDate: '28 de novembro de 2026',
      municipalityHeaderText: 'Telêmaco Borba, 28 de novembro de 2026 - Edição 2001'
    }

    const documents: DocumentItem[] = [
      {
        id: 'doc-1',
        filePath: portraitPdfPath,
        fileName: 'ato-retrato.pdf',
        title: 'Decreto Municipal nº 01/2026',
        description: 'Dispõe sobre expediente administrativo.',
        category: 'Poder Executivo',
        pageCount: 1
      },
      {
        id: 'doc-2',
        filePath: landscapePdfPath,
        fileName: 'ato-paisagem.pdf',
        title: 'Anexo I — Tabela Orçamentária',
        category: 'Licitações e Contratos',
        pageCount: 1
      }
    ]

    const pdfBytes = await composeBoletimPdf({ metadata, documents })
    const outDoc = await PDFDocument.load(pdfBytes)

    // 1 Capa + 1 Sumário + 2 Atos = 4 páginas
    expect(outDoc.getPageCount()).toBe(4)

    for (const page of outDoc.getPages()) {
      const { width, height } = page.getSize()
      expect(width).toBeCloseTo(PAGE_WIDTH, 1)
      expect(height).toBeCloseTo(PAGE_HEIGHT, 1)
    }
  })

  it('respeita opções de omitir Capa e/ou Sumário na composição', async () => {
    const baseMetadata: EditionMetadata = {
      editionNumber: '2001',
      publicationDate: '2026-11-28',
      formattedDate: '28 de novembro de 2026',
      municipalityHeaderText: 'Telêmaco Borba, 28 de novembro de 2026 - Edição 2001'
    }

    const documents: DocumentItem[] = [
      {
        id: 'doc-1',
        filePath: portraitPdfPath,
        fileName: 'ato-retrato.pdf',
        title: 'Decreto Municipal nº 01/2026',
        category: 'Poder Executivo',
        pageCount: 1
      },
      {
        id: 'doc-2',
        filePath: landscapePdfPath,
        fileName: 'ato-paisagem.pdf',
        title: 'Anexo I — Tabela Orçamentária',
        category: 'Licitações e Contratos',
        pageCount: 1
      }
    ]

    // Sem Capa: 1 Sumário + 2 Atos = 3 páginas
    const noCoverDoc = await PDFDocument.load(
      await composeBoletimPdf({
        metadata: { ...baseMetadata, includeCover: false, includeToc: true },
        documents
      })
    )
    expect(noCoverDoc.getPageCount()).toBe(3)

    // Sem Sumário: 1 Capa + 2 Atos = 3 páginas
    const noTocDoc = await PDFDocument.load(
      await composeBoletimPdf({
        metadata: { ...baseMetadata, includeCover: true, includeToc: false },
        documents
      })
    )
    expect(noTocDoc.getPageCount()).toBe(3)

    // Sem Capa e sem Sumário: 2 Atos = 2 páginas
    const contentOnlyDoc = await PDFDocument.load(
      await composeBoletimPdf({
        metadata: { ...baseMetadata, includeCover: false, includeToc: false },
        documents
      })
    )
    expect(contentOnlyDoc.getPageCount()).toBe(2)
  })
})
