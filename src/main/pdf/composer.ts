import fontkit from '@pdf-lib/fontkit'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'
import { randomUUID } from 'crypto'
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from 'pdf-lib'
import type {
  DocumentItem,
  EditionMetadata,
  ExportProfile,
  ExportProgress,
  LayoutConfig,
  TextPlacementConfig
} from '@shared/types'
import { calculateBottomCenterPlacement, PAGE_HEIGHT, PAGE_WIDTH } from './geometry'
import { formatMegabytes, MAX_COMPACT_PDF_BYTES, optimizePdfForProfile } from './optimizer'
import { cleanupTempDir, ExportCanceledError, sanitizePdf } from './sanitizer'
import { calculateTwoPassLayout, TextWidthMeasurer } from './tocBuilder'
import { moveFileAtomic, writeFileAtomic } from '../utils/atomicWrite'

export interface ComposeOptions {
  metadata: EditionMetadata
  documents: DocumentItem[]
  /** Mapa opcional de `documentId -> caminho sanitizado` para evitar re-sanitização */
  resolvedFilePaths?: Record<string, string>
  layoutConfig?: LayoutConfig
  onProgress?: (progress: ExportProgress) => void
}

export interface ExportOptions extends ComposeOptions {
  outputPath: string
  profile: ExportProfile
  /** Quando true, ignora sanitização/otimização via Ghostscript (útil quando binário não está instalado) */
  skipGhostscript?: boolean
  /** Sinal opcional para cancelar a exportação em andamento */
  signal?: AbortSignal
}

function getResourceBaseDir(): string {
  const resourcesPath = (process as NodeJS.Process & { resourcesPath?: string }).resourcesPath
  if (resourcesPath && existsSync(join(resourcesPath, 'layout.config.json'))) {
    return resourcesPath
  }
  return process.cwd()
}

/**
 * Retorna o caminho absoluto do arquivo `layout.config.json`.
 */
export function getLayoutConfigPath(): string {
  return join(getResourceBaseDir(), 'layout.config.json')
}

/**
 * Carrega o arquivo `layout.config.json` do diretório de recursos/projeto.
 */
export function loadLayoutConfig(customPath?: string): LayoutConfig {
  const configPath = customPath ?? getLayoutConfigPath()
  if (!existsSync(configPath)) {
    throw new Error(`Arquivo layout.config.json não encontrado em: ${configPath}`)
  }
  const raw = readFileSync(configPath, 'utf-8')
  return JSON.parse(raw) as LayoutConfig
}

/**
 * Resolve o caminho de um template PDF em `assets/templates/`.
 */
export function getTemplatePath(fileName: 'capa-template.pdf' | 'cabecalho-template.pdf'): string {
  const candidate = join(getResourceBaseDir(), 'assets', 'templates', fileName)
  if (!existsSync(candidate)) {
    throw new Error(`Template vetorial não encontrado: ${candidate}`)
  }
  return candidate
}

function parseHexColor(hex: string): ReturnType<typeof rgb> {
  const cleaned = hex.replace('#', '').trim()
  if (cleaned.length !== 6) {
    return rgb(0, 0, 0)
  }
  const r = parseInt(cleaned.slice(0, 2), 16) / 255
  const g = parseInt(cleaned.slice(2, 4), 16) / 255
  const b = parseInt(cleaned.slice(4, 6), 16) / 255
  if ([r, g, b].some((v) => Number.isNaN(v))) {
    return rgb(0, 0, 0)
  }
  return rgb(r, g, b)
}

function drawAlignedText(
  page: PDFPage,
  text: string,
  config: TextPlacementConfig,
  font: PDFFont
): void {
  const textWidth = font.widthOfTextAtSize(text, config.fontSize)
  let x = config.x

  if (config.align === 'center') {
    x = config.x - textWidth / 2
  } else if (config.align === 'right') {
    x = config.x - textWidth
  }

  page.drawText(text, {
    x,
    y: config.y,
    size: config.fontSize,
    font,
    color: parseHexColor(config.color)
  })
}

function drawContentHeaderTexts(
  page: PDFPage,
  subtitle: string,
  pageNumber: number,
  layout: LayoutConfig,
  fontRegular: PDFFont,
  fontBold: PDFFont
): void {
  drawAlignedText(page, subtitle, layout.contentHeader.subtitleText, fontRegular)
  drawAlignedText(page, String(pageNumber), layout.contentHeader.pageNumberText, fontBold)
}

/**
 * Etapa 2 — Composição Geométrica e Tipográfica (`pdf-lib`):
 * Monta Capa (Pág. 1 sem número), Sumário (Pág. 2..N) e Atos Oficiais (Pág. N+1..M)
 * respeitando a ordem Z-Index especificada em `03-pdf-geometry-spec.md`.
 */
export async function composeBoletimPdf(options: ComposeOptions): Promise<Uint8Array> {
  const layout = options.layoutConfig ?? loadLayoutConfig()
  const pageWidth = layout.page.width ?? PAGE_WIDTH
  const pageHeight = layout.page.height ?? PAGE_HEIGHT

  const pdfDoc = await PDFDocument.create()
  pdfDoc.registerFontkit(fontkit)

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

  const measureWidth: TextWidthMeasurer = (text, fontSize, isBold) =>
    (isBold ? fontBold : fontRegular).widthOfTextAtSize(text, fontSize)

  const includeCover = options.metadata.includeCover ?? true
  const includeToc = options.metadata.includeToc ?? true

  // 1. Capa (opcional — Página 1 sem número de página impresso)
  if (includeCover) {
    const coverTemplateBytes = readFileSync(getTemplatePath('capa-template.pdf'))
    const coverTemplateDoc = await PDFDocument.load(coverTemplateBytes)
    const [embeddedCover] = await pdfDoc.embedPages([coverTemplateDoc.getPage(0)])

    const coverPage = pdfDoc.addPage([pageWidth, pageHeight])
    coverPage.drawPage(embeddedCover, {
      x: 0,
      y: 0,
      width: pageWidth,
      height: pageHeight
    })
    const complementarySuffix = options.metadata.isComplementary ? ' - Complementar' : ''
    const editionLabel = `Edição nº ${options.metadata.editionNumber}${complementarySuffix}`
    drawAlignedText(coverPage, editionLabel, layout.cover.editionText, fontBold)
    drawAlignedText(coverPage, options.metadata.formattedDate, layout.cover.dateText, fontRegular)
  }

  // 2. Cálculo Two-Pass do Sumário e Paginação
  const twoPass = calculateTwoPassLayout(options.documents, layout, measureWidth, {
    includeCover,
    includeToc
  })

  const needsHeader = twoPass.tocPages.length > 0 || twoPass.documents.length > 0
  let embeddedHeader: Awaited<ReturnType<PDFDocument['embedPages']>>[number] | undefined
  if (needsHeader) {
    const headerTemplateBytes = readFileSync(getTemplatePath('cabecalho-template.pdf'))
    const headerTemplateDoc = await PDFDocument.load(headerTemplateBytes)
    ;[embeddedHeader] = await pdfDoc.embedPages([headerTemplateDoc.getPage(0)])
  }

  const complementarySuffix = options.metadata.isComplementary ? ' - Complementar' : ''
  const subtitle =
    options.metadata.municipalityHeaderText ||
    `Telêmaco Borba, ${options.metadata.formattedDate} - Edição ${options.metadata.editionNumber}${complementarySuffix}`

  // 3. Sumário Dinâmico (opcional)
  const marginLeft = layout.header.marginLeft
  const marginRight = layout.header.marginRight
  const rightEdgeX = pageWidth - marginRight

  for (const tocPageLayout of twoPass.tocPages) {
    const tocPage = pdfDoc.addPage([pageWidth, pageHeight])

    // Camada 2: Cabeçalho Vetorial
    if (embeddedHeader) {
      tocPage.drawPage(embeddedHeader, {
        x: 0,
        y: 0,
        width: pageWidth,
        height: pageHeight
      })
    }

    // Camada 3: Subtítulo e número da página
    drawContentHeaderTexts(
      tocPage,
      subtitle,
      tocPageLayout.pageNumber,
      layout,
      fontRegular,
      fontBold
    )

    // Conteúdo do Sumário
    const tocTitleColor = layout.toc.color
      ? parseHexColor(layout.toc.color)
      : rgb(0.06, 0.16, 0.35)

    for (const item of tocPageLayout.items) {
      if (item.kind === 'title') {
        tocPage.drawText(item.text, {
          x: marginLeft,
          y: item.y,
          size: item.fontSize,
          font: fontBold,
          color: tocTitleColor
        })
      } else if (item.kind === 'category') {
        tocPage.drawText(item.text.toUpperCase(), {
          x: marginLeft,
          y: item.y,
          size: item.fontSize,
          font: fontBold,
          color: rgb(0.78, 0.12, 0.16)
        })
      } else {
        const pageNumText = String(item.entry.startPage)
        const pageNumWidth = fontBold.widthOfTextAtSize(pageNumText, layout.toc.itemTitleFontSize)
        tocPage.drawText(pageNumText, {
          x: rightEdgeX - pageNumWidth,
          y: item.y,
          size: layout.toc.itemTitleFontSize,
          font: fontBold,
          color: tocTitleColor
        })

        let lineY = item.y
        for (const titleLine of item.titleLines) {
          tocPage.drawText(titleLine, {
            x: marginLeft,
            y: lineY,
            size: layout.toc.itemTitleFontSize,
            font: fontBold,
            color: rgb(0.08, 0.1, 0.14)
          })
          lineY -= layout.toc.lineHeight
        }

        for (const descLine of item.descriptionLines) {
          tocPage.drawText(descLine, {
            x: marginLeft + 8,
            y: lineY,
            size: layout.toc.itemDescriptionFontSize,
            font: fontRegular,
            color: rgb(0.35, 0.4, 0.48)
          })
          lineY -= layout.toc.lineHeight - 2
        }
      }
    }
  }

  // 4. Corpo do Boletim (Atos Oficiais)
  let currentPageNumber = twoPass.firstContentPage
  const totalDocs = twoPass.documents.length

  for (let i = 0; i < totalDocs; i++) {
    const docItem = twoPass.documents[i]
    options.onProgress?.({
      stage: 'composing',
      current: i + 1,
      total: totalDocs,
      message: `Compondo documento ${i + 1} de ${totalDocs}: ${docItem.title}`
    })

    const sourcePath = options.resolvedFilePaths?.[docItem.id] ?? docItem.filePath
    const srcBytes = readFileSync(sourcePath)
    const srcDoc = await PDFDocument.load(srcBytes, { ignoreEncryption: true })
    const srcPages = srcDoc.getPages()

    for (let p = 0; p < srcPages.length; p++) {
      const srcPage = srcPages[p]
      const cropBox = srcPage.getCropBox()
      const size = srcPage.getSize()
      const srcWidth = cropBox.width > 0 ? cropBox.width : size.width
      const srcHeight = cropBox.height > 0 ? cropBox.height : size.height

      const placement = calculateBottomCenterPlacement(srcWidth, srcHeight, layout)
      const outPage = pdfDoc.addPage([pageWidth, pageHeight])

      // Camada 1 (Base): Página original escalonada e alinhada bottom-center
      // Páginas em branco (sem stream Contents) são tratadas graciosamente mantendo cabeçalho e numeração
      if (srcPage.node.Contents()) {
        const boundingBox =
          cropBox.width > 0 && cropBox.height > 0
            ? {
                left: cropBox.x,
                bottom: cropBox.y,
                right: cropBox.x + cropBox.width,
                top: cropBox.y + cropBox.height
              }
            : undefined
        const [embeddedPage] = await pdfDoc.embedPages([srcPage], boundingBox ? [boundingBox] : undefined)
        outPage.drawPage(embeddedPage, {
          x: placement.drawX,
          y: placement.drawY,
          width: placement.scaledWidth,
          height: placement.scaledHeight
        })
      }

      // Camada 2 (Cabeçalho Vetorial): cabecalho-template.pdf sobreposto
      if (embeddedHeader) {
        outPage.drawPage(embeddedHeader, {
          x: 0,
          y: 0,
          width: pageWidth,
          height: pageHeight
        })
      }

      // Camada 3 (Textos Dinâmicos): Subtítulo + Número da página
      drawContentHeaderTexts(
        outPage,
        subtitle,
        currentPageNumber,
        layout,
        fontRegular,
        fontBold
      )

      currentPageNumber += 1
    }
  }

  return pdfDoc.save()
}

/**
 * Pipeline completo de exportação:
 * 1. Sanitização e achatamento via Ghostscript (Pre-pass)
 * 2. Composição geométrica e tipográfica via pdf-lib
 * 3. Otimização final para Web (~150 DPI) ou Impressão (300 DPI) via Ghostscript (Post-pass)
 */
export async function exportBoletimPdf(options: ExportOptions): Promise<void> {
  const tempWorkDir = join(tmpdir(), `boletim-export-${randomUUID()}`)
  mkdirSync(tempWorkDir, { recursive: true })

  try {
    const resolvedFilePaths: Record<string, string> = { ...(options.resolvedFilePaths ?? {}) }
    const totalDocs = options.documents.length

    // Etapa 1: Sanitização
    if (!options.skipGhostscript) {
      for (let i = 0; i < totalDocs; i++) {
        if (options.signal?.aborted) throw new ExportCanceledError()
        const docItem = options.documents[i]
        if (!resolvedFilePaths[docItem.id]) {
          options.onProgress?.({
            stage: 'sanitizing',
            current: i + 1,
            total: totalDocs,
            message: `Sanitizando PDF ${i + 1} de ${totalDocs}: ${docItem.fileName}`
          })
          const result = await sanitizePdf(docItem.filePath, tempWorkDir, options.signal)
          resolvedFilePaths[docItem.id] = result.sanitizedPath
        }
      }
    }

    if (options.signal?.aborted) throw new ExportCanceledError()

    // Etapa 2: Composição
    const composedBytes = await composeBoletimPdf({
      ...options,
      resolvedFilePaths
    })

    if (options.signal?.aborted) throw new ExportCanceledError()

    const composedTempPath = resolve(tempWorkDir, 'composed-raw.pdf')
    writeFileSync(composedTempPath, composedBytes)

    // Etapa 3: Otimização + Escrita Atômica no destino final
    if (!options.skipGhostscript) {
      const optimizingMessage =
        options.profile === 'compact'
          ? 'Compactando PDF para limite máximo de 15 MB...'
          : options.profile === 'web'
            ? 'Otimizando PDF para Web (150 DPI)...'
            : 'Otimizando PDF para Impressão (300 DPI)...'

      options.onProgress?.({
        stage: 'optimizing',
        current: 1,
        total: 1,
        message: optimizingMessage
      })
      const optimizedTempPath = resolve(tempWorkDir, 'optimized-final.pdf')
      await optimizePdfForProfile(
        composedTempPath,
        optimizedTempPath,
        options.profile,
        options.signal,
        (passIndex, totalPasses, presetLabel) => {
          options.onProgress?.({
            stage: 'optimizing',
            current: passIndex,
            total: totalPasses,
            message: `${presetLabel} (limite 15 MB)...`
          })
        }
      )
      if (options.signal?.aborted) throw new ExportCanceledError()
      moveFileAtomic(optimizedTempPath, options.outputPath)
    } else {
      if (options.profile === 'compact' && composedBytes.byteLength > MAX_COMPACT_PDF_BYTES) {
        throw new Error(
          `Ghostscript ausente: o PDF gerado possui ${formatMegabytes(composedBytes.byteLength)}, acima do limite de 15 MB. Instale/restaure o Ghostscript para ativar a alta compressão.`
        )
      }
      writeFileAtomic(options.outputPath, composedBytes)
    }

    options.onProgress?.({
      stage: 'done',
      current: 1,
      total: 1,
      message: 'Boletim Oficial exportado com sucesso!'
    })
  } catch (error) {
    options.onProgress?.({
      stage: 'error',
      current: 0,
      total: 1,
      message: error instanceof Error ? error.message : 'Erro desconhecido na exportação do PDF'
    })
    throw error
  } finally {
    cleanupTempDir(tempWorkDir)
  }
}
