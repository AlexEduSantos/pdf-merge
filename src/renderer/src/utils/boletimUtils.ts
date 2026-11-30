import type { DocumentItem } from '@shared/types'

const MONTHS_PT = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro'
] as const

/**
 * Retorna a data local atual no formato ISO `YYYY-MM-DD`.
 */
export function getTodayIsoDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Converte uma string ISO (`YYYY-MM-DD`) para formato por extenso em português
 * (ex: `"2026-11-28"` -> `"28 de novembro de 2026"`).
 */
export function formatIsoDateToPortuguese(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim())
  if (!match) return ''
  const year = Number(match[1])
  const monthIndex = Number(match[2]) - 1
  const day = Number(match[3])
  const monthName = MONTHS_PT[monthIndex]
  if (!monthName || day < 1 || day > 31) return ''
  return `${day} de ${monthName} de ${year}`
}

/**
 * Monta o texto padrão do cabeçalho municipal.
 */
export function buildMunicipalityHeaderText(formattedDate: string, editionNumber: string): string {
  return `Telêmaco Borba, ${formattedDate} - Edição ${editionNumber}`
}

/**
 * Calcula rapidamente o intervalo `startPage`/`endPage` de cada documento na UI
 * considerando Capa (pág. 1) + Sumário dinâmico (estimado em blocos por altura).
 */
export function computeQueuePagination(documents: DocumentItem[]): {
  documents: DocumentItem[]
  tocPageCount: number
  totalPages: number
} {
  if (documents.length === 0) {
    return { documents: [], tocPageCount: 1, totalPages: 2 }
  }

  // Estimativa de linhas do sumário compatível com layout.config.json (altura útil ~675 pt)
  const usableHeight = 640
  let usedHeight = 30 // Título SUMÁRIO
  let tocPages = 1
  let lastCategory = ''

  for (const doc of documents) {
    const cat = doc.category.trim() || 'Outros'
    let itemHeight = 22
    if (doc.description && doc.description.trim().length > 0) {
      itemHeight += Math.ceil(doc.description.length / 75) * 12
    }
    if (doc.title.length > 65) {
      itemHeight += Math.floor(doc.title.length / 65) * 14
    }
    if (cat !== lastCategory) {
      itemHeight += 24
      lastCategory = cat
    }

    if (usedHeight + itemHeight > usableHeight) {
      tocPages += 1
      usedHeight = itemHeight
    } else {
      usedHeight += itemHeight
    }
  }

  let cursor = 1 + tocPages + 1
  const paginated = documents.map((doc) => {
    const count = Math.max(1, doc.pageCount)
    const startPage = cursor
    const endPage = startPage + count - 1
    cursor = endPage + 1
    return {
      ...doc,
      startPage,
      endPage
    }
  })

  return {
    documents: paginated,
    tocPageCount: tocPages,
    totalPages: cursor - 1
  }
}

/**
 * Agrupa e ordena documentos seguindo a ordem hierárquica de categorias configurada,
 * preservando a ordem relativa dentro de cada grupo.
 */
export function sortDocumentsByCategoryClient(
  documents: DocumentItem[],
  categoryOrder: readonly string[]
): DocumentItem[] {
  const rankMap = new Map<string, number>()
  categoryOrder.forEach((cat, idx) => rankMap.set(cat.toLowerCase(), idx))

  return [...documents]
    .map((doc, idx) => ({ doc, idx }))
    .sort((a, b) => {
      const rankA = rankMap.get(a.doc.category.toLowerCase()) ?? Number.MAX_SAFE_INTEGER
      const rankB = rankMap.get(b.doc.category.toLowerCase()) ?? Number.MAX_SAFE_INTEGER
      if (rankA !== rankB) return rankA - rankB
      return a.idx - b.idx
    })
    .map((item) => item.doc)
}
