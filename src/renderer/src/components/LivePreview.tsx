import React, { useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { ChevronLeft, ChevronRight, Maximize2, Minus, Plus, RefreshCw } from 'lucide-react'

// Configura worker local do pdfjs-dist (100% offline, sem CDN)
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker

interface LivePreviewProps {
  pdfBytes: Uint8Array | null
  isGenerating: boolean
  error: string | null
  includeCover: boolean
  tocPageCount: number
  onRefresh: () => void
}

export const LivePreview: React.FC<LivePreviewProps> = ({
  pdfBytes,
  isGenerating,
  error,
  includeCover,
  tocPageCount,
  onRefresh
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null)
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [renderError, setRenderError] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [numPages, setNumPages] = useState(0)
  const [zoom, setZoom] = useState(0.9)

  const hasPdfBytes = Boolean(pdfBytes && pdfBytes.byteLength > 0)

  // Carrega o PDF composto no pdfjs-dist sempre que `pdfBytes` mudar
  useEffect(() => {
    if (!pdfBytes || pdfBytes.byteLength === 0) {
      setPdfDoc(null)
      setNumPages(0)
      setRenderError(null)
      return
    }

    let cancelled = false
    setRenderError(null)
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
          console.error('[LivePreview] Erro ao carregar preview PDF:', err)
          setRenderError(err instanceof Error ? err.message : 'Erro ao carregar preview PDF')
        }
      })

    return () => {
      cancelled = true
      setPdfDoc(null)
      if (!loadingTask.destroyed) {
        void loadingTask.destroy().catch(() => {
          // Ignora erro de destruição durante cancelamento
        })
      }
    }
  }, [pdfBytes])

  const effectiveNumPages = hasPdfBytes ? numPages : 0

  // Renderiza a página atual no canvas
  useEffect(() => {
    if (
      !hasPdfBytes ||
      !pdfDoc ||
      !canvasRef.current ||
      currentPage < 1 ||
      currentPage > effectiveNumPages
    ) {
      return
    }

    let cancelled = false

    const renderPage = async (): Promise<void> => {
      try {
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel()
          try {
            await renderTaskRef.current.promise
          } catch {
            // Cancelamento esperado
          }
          renderTaskRef.current = null
        }

        if (cancelled || !canvasRef.current) return

        const page = await pdfDoc.getPage(currentPage)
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

        const task = page.render({
          canvasContext: context,
          canvas,
          viewport
        })
        renderTaskRef.current = task
        await task.promise
        if (renderTaskRef.current === task) {
          renderTaskRef.current = null
        }
      } catch (err) {
        if (cancelled) return
        const name = err instanceof Error ? err.name : ''
        if (name === 'RenderingCancelledException' || name === 'AbortException') {
          return
        }
        console.error('[LivePreview] Erro ao renderizar página do preview:', err)
        setRenderError(err instanceof Error ? err.message : 'Erro ao renderizar página')
      }
    }

    void renderPage()

    return () => {
      cancelled = true
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel()
      }
    }
  }, [hasPdfBytes, pdfDoc, currentPage, effectiveNumPages, zoom])

  const coverPages = includeCover ? 1 : 0
  const hasTocAnchor = tocPageCount > 0
  const tocStartPage = coverPages + 1
  const firstContentPage = coverPages + tocPageCount + 1
  const hasContentPages = effectiveNumPages >= firstContentPage

  const activeSection: 'cover' | 'toc' | 'content' =
    includeCover && currentPage === 1
      ? 'cover'
      : hasTocAnchor && currentPage <= coverPages + tocPageCount
        ? 'toc'
        : 'content'

  return (
    <section className="flex h-full flex-col bg-slate-200/70 dark:bg-zinc-900">
      {/* Barra de controles do Preview */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-2 dark:border-zinc-800 dark:bg-zinc-950">
        {/* Esquerda: Âncoras + Navegação de página */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Âncoras de seção */}
          {(includeCover || hasTocAnchor || hasContentPages) && (
            <div className="inline-flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-zinc-800/90">
              {includeCover && (
                <button
                  type="button"
                  disabled={effectiveNumPages < 1}
                  onClick={() => setCurrentPage(1)}
                  className={`rounded-md px-2.5 py-1 text-xs transition disabled:opacity-40 ${
                    activeSection === 'cover' && effectiveNumPages > 0
                      ? 'bg-white font-semibold text-slate-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                      : 'font-medium text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  Capa
                </button>
              )}

              {hasTocAnchor && (
                <button
                  type="button"
                  disabled={effectiveNumPages < tocStartPage}
                  onClick={() => setCurrentPage(tocStartPage)}
                  className={`rounded-md px-2.5 py-1 text-xs transition disabled:opacity-40 ${
                    activeSection === 'toc' && effectiveNumPages > 0
                      ? 'bg-white font-semibold text-slate-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                      : 'font-medium text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  Sumário
                </button>
              )}

              <button
                type="button"
                disabled={!hasContentPages}
                onClick={() => setCurrentPage(firstContentPage)}
                className={`rounded-md px-2.5 py-1 text-xs transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  activeSection === 'content' && hasContentPages
                    ? 'bg-white font-semibold text-slate-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                    : 'font-medium text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                Atos Oficiais
              </button>
            </div>
          )}

          <div className="h-5 w-px bg-slate-200 dark:bg-zinc-800" />

          {/* Navegação de páginas */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1 || effectiveNumPages === 0}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              title="Página anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[96px] text-center text-xs font-semibold text-slate-700 dark:text-zinc-200">
              {effectiveNumPages > 0 ? `Página ${currentPage} de ${effectiveNumPages}` : '—'}
            </span>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(effectiveNumPages, p + 1))}
              disabled={currentPage >= effectiveNumPages || effectiveNumPages === 0}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              title="Próxima página"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {isGenerating && (
            <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
              Atualizando...
            </span>
          )}
        </div>

        {/* Direita: Zoom + Ajustar + Atualizar */}
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 px-1 py-0.5 dark:bg-zinc-800/90">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
              className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-600 hover:bg-white dark:text-zinc-300 dark:hover:bg-zinc-700"
              title="Diminuir zoom"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[42px] text-center text-xs font-semibold text-slate-700 dark:text-zinc-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))))}
              className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-600 hover:bg-white dark:text-zinc-300 dark:hover:bg-zinc-700"
              title="Aumentar zoom"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setZoom((z) => (Math.abs(z - 0.9) < 0.01 ? 1.15 : 0.9))}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            title="Alternar ajuste de zoom"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>

          <div className="h-5 w-px bg-slate-200 dark:bg-zinc-800" />

          <button
            type="button"
            onClick={onRefresh}
            disabled={isGenerating}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </div>
      </div>

      {/* Área do Canvas */}
      <div className="flex flex-1 items-start justify-center overflow-auto p-6">
        {error || renderError ? (
          <div className="max-w-md rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
            <strong>Erro ao gerar pré-visualização:</strong> {error ?? renderError}
          </div>
        ) : effectiveNumPages > 0 ? (
          <div className="rounded shadow-lg ring-1 ring-slate-300 dark:ring-zinc-700">
            <canvas ref={canvasRef} className="block bg-white" />
          </div>
        ) : (
          <div className="mt-16 text-center text-sm text-slate-500 dark:text-zinc-400">
            {isGenerating
              ? 'Gerando pré-visualização do Boletim...'
              : 'Nenhuma página para visualizar. Adicione PDFs ou habilite Capa/Sumário.'}
          </div>
        )}
      </div>
    </section>
  )
}
