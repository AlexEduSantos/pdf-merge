import { describe, expect, it } from 'vitest'
import type { DocumentItem } from '@shared/types'
import { calculateTwoPassLayout, sortDocumentsByCategory } from '../tocBuilder'

function makeDoc(id: string, category: string, pageCount: number, title?: string): DocumentItem {
  return {
    id,
    filePath: `/tmp/${id}.pdf`,
    fileName: `${id}.pdf`,
    title: title ?? `Documento ${id}`,
    category,
    pageCount
  }
}

describe('tocBuilder - calculateTwoPassLayout', () => {
  it('calcula paginação com 1 página de sumário (Capa = 1, Sumário = 2, Atos = 3+)', () => {
    const docs = [
      makeDoc('1', 'Poder Executivo', 2),
      makeDoc('2', 'Atos do Legislativo', 3)
    ]

    const result = calculateTwoPassLayout(docs)

    expect(result.tocPageCount).toBe(1)
    expect(result.firstContentPage).toBe(3)
    expect(result.totalPages).toBe(7) // 1 capa + 1 sumário + 2 + 3
    expect(result.documents[0].startPage).toBe(3)
    expect(result.documents[0].endPage).toBe(4)
    expect(result.documents[1].startPage).toBe(5)
    expect(result.documents[1].endPage).toBe(7)
  })

  it('executa Two-Pass e desloca startPage/endPage quando o sumário ultrapassa 1 página', () => {
    const docs: DocumentItem[] = Array.from({ length: 35 }, (_, idx) =>
      makeDoc(
        String(idx + 1),
        idx % 2 === 0 ? 'Poder Executivo' : 'Licitações e Contratos',
        2,
        `Portaria Municipal nº ${1000 + idx} de 28 de novembro de 2026 — Designação de Servidor`
      )
    )

    const result = calculateTwoPassLayout(docs)

    expect(result.tocPageCount).toBeGreaterThan(1)
    expect(result.firstContentPage).toBe(1 + result.tocPageCount + 1)
    expect(result.documents[0].startPage).toBe(result.firstContentPage)
    expect(result.documents[0].endPage).toBe(result.firstContentPage + 1)

    // Garante continuidade exata entre documentos
    for (let i = 1; i < result.documents.length; i++) {
      expect(result.documents[i].startPage).toBe((result.documents[i - 1].endPage ?? 0) + 1)
    }
  })

  it('agrupa e ordena por categoria preservando a ordem relativa interna', () => {
    const docs = [
      makeDoc('a', 'Recursos Humanos', 1),
      makeDoc('b', 'Poder Executivo', 1),
      makeDoc('c', 'Recursos Humanos', 1),
      makeDoc('d', 'Atos do Legislativo', 1)
    ]

    const sorted = sortDocumentsByCategory(docs, [
      'Poder Executivo',
      'Atos do Legislativo',
      'Recursos Humanos'
    ])

    expect(sorted.map((d) => d.id)).toEqual(['b', 'd', 'a', 'c'])
  })

  it('recalcula paginação sem Capa (Sumário inicia na pág. 1, Atos na pág. 2+)', () => {
    const docs = [
      makeDoc('1', 'Poder Executivo', 2),
      makeDoc('2', 'Atos do Legislativo', 3)
    ]

    const result = calculateTwoPassLayout(docs, {}, undefined, {
      includeCover: false,
      includeToc: true
    })

    expect(result.coverPageCount).toBe(0)
    expect(result.tocPageCount).toBe(1)
    expect(result.tocPages[0].pageNumber).toBe(1)
    expect(result.firstContentPage).toBe(2)
    expect(result.totalPages).toBe(6) // 1 sumário + 2 + 3
    expect(result.documents[0].startPage).toBe(2)
    expect(result.documents[0].endPage).toBe(3)
    expect(result.documents[1].startPage).toBe(4)
    expect(result.documents[1].endPage).toBe(6)
  })

  it('recalcula paginação sem Sumário (Capa = 1, Atos iniciam na pág. 2)', () => {
    const docs = [
      makeDoc('1', 'Poder Executivo', 2),
      makeDoc('2', 'Atos do Legislativo', 3)
    ]

    const result = calculateTwoPassLayout(docs, {}, undefined, {
      includeCover: true,
      includeToc: false
    })

    expect(result.coverPageCount).toBe(1)
    expect(result.tocPageCount).toBe(0)
    expect(result.tocPages).toHaveLength(0)
    expect(result.firstContentPage).toBe(2)
    expect(result.totalPages).toBe(6) // 1 capa + 2 + 3
    expect(result.documents[0].startPage).toBe(2)
    expect(result.documents[0].endPage).toBe(3)
    expect(result.documents[1].startPage).toBe(4)
    expect(result.documents[1].endPage).toBe(6)
  })

  it('recalcula paginação sem Capa e sem Sumário (Atos iniciam na pág. 1)', () => {
    const docs = [
      makeDoc('1', 'Poder Executivo', 2),
      makeDoc('2', 'Atos do Legislativo', 3)
    ]

    const result = calculateTwoPassLayout(docs, {}, undefined, {
      includeCover: false,
      includeToc: false
    })

    expect(result.coverPageCount).toBe(0)
    expect(result.tocPageCount).toBe(0)
    expect(result.tocPages).toHaveLength(0)
    expect(result.firstContentPage).toBe(1)
    expect(result.totalPages).toBe(5) // 2 + 3
    expect(result.documents[0].startPage).toBe(1)
    expect(result.documents[0].endPage).toBe(2)
    expect(result.documents[1].startPage).toBe(3)
    expect(result.documents[1].endPage).toBe(5)
  })
})
