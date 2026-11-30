import React, { useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { ChevronLeft, ChevronRight, RefreshCw, ZoomIn, ZoomOut } from 'lucide-react'

// Configura worker local do pdfjs-dist (100% offline, sem CDN)
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker

interface LivePreviewProps {
  pdfBytes: Uint8Array | null
  isGenerating: boolean
  error: string | null
  tocPageCount: number
  onRefresh: () => void
}

export const LivePreview: React.FC<LivePreviewProps> = ({
  pdfBytes,
  isGenerating,
  error,
  tocPageCount,
  onRefresh
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [numPages, setNumPages] = useState(0)
  const [zoom, setZoom] = useState(0.9)

  const hasPdfBytes = Boolean(pdfBytes && pdfBytes.byteLength > 0)

  // Carrega o PDF composto no pdfjs-dist sempre que `pdfBytes` mudar
  useEffect(() => {
    if (!pdfBytes || pdfBytes.byteLength === 0) {
      return
    }

    let cancelled = false
    const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() })
    loadingTask.promise
      .then((doc) => {
        if (cancelled) {
          return
        }
        setPdfDoc(doc)
        setNumPages(doc.numPages)
        setCurrentPage((prev) => Math.min(Math.max(1, prev), doc.numPages))
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Erro ao carregar preview PDF:', err)
        }
      })

    return () => {
      cancelled = true
      void loadingTask.destroy()
    }
  }, [pdfBytes])

  const effectiveNumPages = hasPdfBytes ? numPages : 0

  // Renderiza a página atual no canvas
  useEffect(() => {
    if (!hasPdfBytes || !pdfDoc || !canvasRef.current || currentPage < 1 || currentPage > effectiveNumPages) {
      return
    }

    let cancelled = false
    let renderTask: pdfjsLib.RenderTask | null = null

    pdfDoc.getPage(currentPage).then((page) => {
      if (cancelled || !canvasRef.current) return

      const viewport = page.getViewport({ scale: zoom })
      const canvas = canvasRef.current
      const context = canvas.getContext('2d')
      if (!context) return

      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.floor(viewport.width * dpr)
      canvas.height = Math.floor(viewport.height * dpr)
      canvas.style.width = `${Math.floor(viewport.width)}px`
      canvas.style.height = `${Math.floor(viewport.height)}px`

      context.setTransform(dpr, 0, 0, dpr, 0, 0)

      renderTask = page.render({
        canvasContext: context,
        canvas,
        viewport
      })
      void renderTask.promise.catch(() => {
        // Cancelamentos de render ao trocar de página rapidamente são esperados
      })
    })

    return () => {
      cancelled = true
      renderTask?.cancel()
    }
  }, [hasPdfBytes, pdfDoc, currentPage, effectiveNumPages, zoom])

  const pageLabel =
    currentPage === 1
      ? 'Capa'
      : currentPage <= 1 + tocPageCount
        ? 'Sumário'
        : 'Ato Oficial'

  return (
    <section className="flex h-full flex-col bg-slate-200/70">
      {/* Barra de controles do Preview */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-slate-800">Pré-visualização</h2>
          {numPages > 0 && (
            <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {pageLabel}
            </span>
          )}
          {isGenerating && (
            <span className="text-xs font-medium text-blue-600">Atualizando...</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Navegação de páginas */}
          <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1 py-0.5">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1 || numPages === 0}
              className="rounded p-1 text-slate-600 hover:bg-white disabled:opacity-40"
              title="Página anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[82px] text-center text-xs font-medium text-slate-700">
              {numPages > 0 ? `Pág. ${currentPage} / ${numPages}` : '—'}
            </span>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
              disabled={currentPage >= numPages || numPages === 0}
              className="rounded p-1 text-slate-600 hover:bg-white disabled:opacity-40"
              title="Próxima página"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Zoom */}
          <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1 py-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
              className="rounded p-1 text-slate-600 hover:bg-white"
              title="Diminuir zoom"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[44px] text-center text-xs font-medium text-slate-700">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
              className="rounded p-1 text-slate-600 hover:bg-white"
              title="Aumentar zoom"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isGenerating}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </div>
      </div>

      {/* Área do Canvas */}
      <div className="flex flex-1 items-start justify-center overflow-auto p-6">
        {error ? (
          <div className="max-w-md rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <strong>Erro ao gerar pré-visualização:</strong> {error}
          </div>
        ) : numPages > 0 ? (
          <div className="rounded shadow-lg ring-1 ring-slate-300">
            <canvas ref={canvasRef} className="block bg-white" />
          </div>
        ) : (
          <div className="mt-16 text-center text-sm text-slate-500">
            Gerando pré-visualização do Boletim...
          </div>
        )}
      </div>
    </section>
  )
}
