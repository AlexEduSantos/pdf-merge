import type { DocumentItem, LayoutConfig, TocEntry } from '@shared/types'
import { calculateContentBox, PAGE_WIDTH } from './geometry'

export interface TocGroup {
  category: string
  entries: TocEntry[]
}

export interface TocPageLayout {
  pageNumber: number
  items: TocRenderLine[]
}

export type TocRenderLine =
  | {
      kind: 'title'
      text: string
      y: number
      fontSize: number
    }
  | {
      kind: 'category'
      text: string
      y: number
      fontSize: number
    }
  | {
      kind: 'entry'
      entry: TocEntry
      titleLines: string[]
      descriptionLines: string[]
      y: number
      height: number
    }

export interface TwoPassLayoutOptions {
  /** Incluir página de Capa (padrão: true) */
  includeCover?: boolean
  /** Incluir páginas de Sumário (padrão: true) */
  includeToc?: boolean
}

export interface TwoPassLayoutResult {
  /** Quantidade de páginas de Capa (0 ou 1) */
  coverPageCount: number
  /** Quantidade total de páginas ocupadas pelo Sumário */
  tocPageCount: number
  /** Página inicial dos Atos Oficiais (coverPageCount + tocPageCount + 1) */
  firstContentPage: number
  /** Total de páginas do Boletim completo */
  totalPages: number
  /** Documentos com `startPage` e `endPage` recalculados */
  documents: DocumentItem[]
  /** Páginas do Sumário prontas para renderização */
  tocPages: TocPageLayout[]
}

/** Função de medição de largura de texto (permite injetar métricas reais de fonte do pdf-lib) */
export type TextWidthMeasurer = (text: string, fontSize: number, isBold: boolean) => number

/**
 * Estimativa determinística de largura de texto quando nenhuma fonte `pdf-lib` é fornecida.
 */
export const defaultTextWidthMeasurer: TextWidthMeasurer = (text, fontSize, isBold) => {
  const factor = isBold ? 0.56 : 0.52
  return text.length * fontSize * factor
}

/**
 * Quebra um texto em múltiplas linhas respeitando `maxWidth`.
 */
export function wrapText(
  text: string,
  maxWidth: number,
  fontSize: number,
  isBold: boolean,
  measureWidth: TextWidthMeasurer = defaultTextWidthMeasurer
): string[] {
  const normalized = text.trim()
  if (!normalized) return []

  const words = normalized.split(/\s+/)
  const lines: string[] = []
  let currentLine = ''

  for (const word of words) {
    const candidate = currentLine ? `${currentLine} ${word}` : word
    if (measureWidth(candidate, fontSize, isBold) <= maxWidth || !currentLine) {
      currentLine = candidate
    } else {
      lines.push(currentLine)
      currentLine = word
    }
  }

  if (currentLine) {
    lines.push(currentLine)
  }

  return lines
}

/**
 * Ordena documentos agrupando por categoria conforme a ordem hierárquica configurada,
 * mantendo a ordem relativa dentro de cada grupo.
 */
export function sortDocumentsByCategory(
  documents: DocumentItem[],
  categoryOrder: readonly string[]
): DocumentItem[] {
  const orderMap = new Map<string, number>()
  categoryOrder.forEach((cat, idx) => orderMap.set(cat.toLowerCase(), idx))

  return [...documents]
    .map((doc, originalIndex) => ({ doc, originalIndex }))
    .sort((a, b) => {
      const rankA = orderMap.get(a.doc.category.toLowerCase()) ?? Number.MAX_SAFE_INTEGER
      const rankB = orderMap.get(b.doc.category.toLowerCase()) ?? Number.MAX_SAFE_INTEGER
      if (rankA !== rankB) return rankA - rankB
      return a.originalIndex - b.originalIndex
    })
    .map((item) => item.doc)
}

/**
 * Constrói as páginas do Sumário para um conjunto de entradas já paginadas.
 */
function buildTocPages(
  entries: TocEntry[],
  layout: Partial<LayoutConfig>,
  measureWidth: TextWidthMeasurer,
  startPageNumber: number
): TocPageLayout[] {
  const contentBox = calculateContentBox(layout)
  const pageHeight = layout.page?.height ?? 841.89
  const headerHeight = layout.header?.height ?? 130
  const marginTopBelowHeader = layout.header?.marginTopBelowHeader ?? 16
  const marginBottom = layout.header?.marginBottom ?? 20
  const marginLeft = layout.header?.marginLeft ?? 20
  const pageWidth = layout.page?.width ?? PAGE_WIDTH
  const marginRight = layout.header?.marginRight ?? 20

  const tocCfg = {
    title: layout.toc?.title ?? 'SUMÁRIO',
    titleFontSize: layout.toc?.titleFontSize ?? 16,
    categoryFontSize: layout.toc?.categoryFontSize ?? 11.5,
    itemTitleFontSize: layout.toc?.itemTitleFontSize ?? 10,
    itemDescriptionFontSize: layout.toc?.itemDescriptionFontSize ?? 8.5,
    lineHeight: layout.toc?.lineHeight ?? 14,
    categorySpacing: layout.toc?.categorySpacing ?? 14,
    itemSpacing: layout.toc?.itemSpacing ?? 8
  }

  const topY = pageHeight - headerHeight - marginTopBelowHeader
  const minY = marginBottom + 10
  // Reserva espaço à direita para o número da página
  const textMaxWidth = pageWidth - marginLeft - marginRight - 55

  const pages: TocPageLayout[] = []
  let currentPageNumber = startPageNumber
  let currentItems: TocRenderLine[] = [
    {
      kind: 'title',
      text: tocCfg.title,
      y: topY,
      fontSize: tocCfg.titleFontSize
    }
  ]
  let cursorY = topY - tocCfg.titleFontSize - 14

  const pushNewPage = (): void => {
    pages.push({ pageNumber: currentPageNumber, items: currentItems })
    currentPageNumber += 1
    currentItems = []
    cursorY = topY
  }

  // Agrupa entradas por categoria mantendo a ordem de aparição
  const groups: TocGroup[] = []
  const groupIndex = new Map<string, number>()
  for (const entry of entries) {
    const key = entry.category.trim() || 'Outros'
    let idx = groupIndex.get(key)
    if (idx === undefined) {
      idx = groups.length
      groupIndex.set(key, idx)
      groups.push({ category: key, entries: [] })
    }
    groups[idx].entries.push(entry)
  }

  for (const group of groups) {
    const categoryBlockHeight = tocCfg.categoryFontSize + 6
    // Evita deixar cabeçalho de categoria órfão no fim da página
    const firstEntry = group.entries[0]
    const firstTitleLines = firstEntry
      ? wrapText(firstEntry.title, textMaxWidth, tocCfg.itemTitleFontSize, true, measureWidth)
      : []
    const firstDescLines = firstEntry?.description
      ? wrapText(
          firstEntry.description,
          textMaxWidth,
          tocCfg.itemDescriptionFontSize,
          false,
          measureWidth
        )
      : []
    const firstEntryHeight =
      firstTitleLines.length * tocCfg.lineHeight +
      firstDescLines.length * (tocCfg.lineHeight - 2) +
      tocCfg.itemSpacing

    if (cursorY - (categoryBlockHeight + firstEntryHeight) < minY) {
      pushNewPage()
    }

    currentItems.push({
      kind: 'category',
      text: group.category,
      y: cursorY,
      fontSize: tocCfg.categoryFontSize
    })
    cursorY -= categoryBlockHeight

    for (const entry of group.entries) {
      const titleLines = wrapText(
        entry.title,
        textMaxWidth,
        tocCfg.itemTitleFontSize,
        true,
        measureWidth
      )
      const descriptionLines = entry.description
        ? wrapText(
            entry.description,
            textMaxWidth,
            tocCfg.itemDescriptionFontSize,
            false,
            measureWidth
          )
        : []

      const entryHeight =
        titleLines.length * tocCfg.lineHeight +
        descriptionLines.length * (tocCfg.lineHeight - 2) +
        tocCfg.itemSpacing

      if (cursorY - entryHeight < minY && contentBox.boxHeight > entryHeight) {
        pushNewPage()
      }

      currentItems.push({
        kind: 'entry',
        entry,
        titleLines,
        descriptionLines,
        y: cursorY,
        height: entryHeight
      })
      cursorY -= entryHeight
    }

    cursorY -= tocCfg.categorySpacing - tocCfg.itemSpacing
  }

  pages.push({ pageNumber: currentPageNumber, items: currentItems })
  return pages
}

/**
 * Algoritmo de cálculo de paginação em duas passadas (Two-Pass Layout):
 * - Capa (opcional): Página 1 (sem número impresso)
 * - Sumário (opcional): Páginas agrupadas por Categoria iniciando após a capa (ou na pág. 1)
 * - Atos Oficiais: cada documento inicia obrigatoriamente em nova página
 */
export function calculateTwoPassLayout(
  documents: DocumentItem[],
  layout: Partial<LayoutConfig> = {},
  measureWidth: TextWidthMeasurer = defaultTextWidthMeasurer,
  options: TwoPassLayoutOptions = {}
): TwoPassLayoutResult {
  const includeCover = options.includeCover ?? true
  const includeToc = options.includeToc ?? true
  const coverPageCount = includeCover ? 1 : 0
  const tocStartPage = coverPageCount + 1

  const computeWithTocCount = (
    estimatedTocPages: number
  ): { paginatedDocs: DocumentItem[]; entries: TocEntry[]; lastPage: number } => {
    let nextPage = coverPageCount + estimatedTocPages + 1
    const paginatedDocs: DocumentItem[] = []
    const entries: TocEntry[] = []

    for (const doc of documents) {
      const safePageCount = Math.max(1, doc.pageCount)
      const startPage = nextPage
      const endPage = startPage + safePageCount - 1
      nextPage = endPage + 1

      paginatedDocs.push({
        ...doc,
        startPage,
        endPage
      })

      entries.push({
        documentId: doc.id,
        title: doc.title,
        description: doc.description,
        category: doc.category,
        startPage,
        endPage
      })
    }

    return { paginatedDocs, entries, lastPage: nextPage - 1 }
  }

  if (!includeToc) {
    const finalResult = computeWithTocCount(0)
    const firstContentPage = coverPageCount + 1
    const totalPages = documents.length > 0 ? finalResult.lastPage : coverPageCount

    return {
      coverPageCount,
      tocPageCount: 0,
      firstContentPage,
      totalPages,
      documents: finalResult.paginatedDocs,
      tocPages: []
    }
  }

  // Passada 1: assume 1 página de sumário para medir quantas páginas o sumário realmente ocupa
  const pass1 = computeWithTocCount(1)
  const tocPagesPass1 = buildTocPages(pass1.entries, layout, measureWidth, tocStartPage)
  let tocPageCount = tocPagesPass1.length

  // Passada 2 (e eventual convergência caso a mudança de dígitos altere a quebra)
  let finalResult = computeWithTocCount(tocPageCount)
  let finalTocPages = buildTocPages(finalResult.entries, layout, measureWidth, tocStartPage)

  if (finalTocPages.length !== tocPageCount) {
    tocPageCount = finalTocPages.length
    finalResult = computeWithTocCount(tocPageCount)
    finalTocPages = buildTocPages(finalResult.entries, layout, measureWidth, tocStartPage)
  }

  const firstContentPage = coverPageCount + tocPageCount + 1
  const totalPages =
    documents.length > 0 ? finalResult.lastPage : coverPageCount + tocPageCount

  return {
    coverPageCount,
    tocPageCount,
    firstContentPage,
    totalPages,
    documents: finalResult.paginatedDocs,
    tocPages: finalTocPages
  }
}
