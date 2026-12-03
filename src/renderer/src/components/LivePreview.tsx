import React, { useCallback, useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { ChevronLeft, ChevronRight, FileText, Maximize2, Minus, Plus, RefreshCw } from 'lucide-react'
import type { LayoutConfig } from '@shared/types'

// Configura worker local do pdfjs-dist (100% offline, sem CDN)
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker

interface LivePreviewProps {
  pdfBytes: Uint8Array | null
  isGenerating: boolean
  error: string | null
  includeCover: boolean
  tocPageCount: number
  documentsCount: number
  currentPage: number
  onChangePage: (page: number) => void
  zoom: number
  onChangeZoom: (zoom: number) => void
  showGuides: boolean
  layoutConfig: LayoutConfig | null
  fitRequestNonce: number
  onRefresh: () => void
}

export const LivePreview: React.FC<LivePreviewProps> = ({
  pdfBytes,
  isGenerating,
  error,
  includeCover,
  tocPageCount,
  documentsCount,
  currentPage,
  onChangePage,
  zoom,
  onChangeZoom,
  showGuides,
  layoutConfig,
  fitRequestNonce,
  onRefresh
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null)
  const lastWheelNavRef = useRef<number>(0)

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [renderError, setRenderError] = useState<string | null>(null)
  const [numPages, setNumPages] = useState(0)
  const [pageInput, setPageInput] = useState(String(currentPage))
  const [canvasCssSize, setCanvasCssSize] = useState<{ width: number; height: number } | null>(null)

  const hasPdfBytes = Boolean(pdfBytes && pdfBytes.byteLength > 0)
  const effectiveNumPages = hasPdfBytes ? numPages : 0

  useEffect(() => {
    setPageInput(String(currentPage))
  }, [currentPage])

  // Carrega o PDF composto no pdfjs-dist sempre que `pdfBytes` mudar
  useEffect(() => {
    if (!pdfBytes || pdfBytes.byteLength === 0) {
      setPdfDoc(null)
      setNumPages(0)
      setRenderError(null)
      setCanvasCssSize(null)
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
        if (currentPage > doc.numPages) {
          onChangePage(Math.max(1, doc.numPages))
        }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdfBytes])

  const fitPageToContainer = useCallback(() => {
    const container = containerRef.current
    if (!container) return
    const pageW = layoutConfig?.page.width ?? 595.28
    const pageH = layoutConfig?.page.height ?? 841.89
    const availW = Math.max(240, container.clientWidth - 48)
    const availH = Math.max(240, container.clientHeight - 48)
    const fitScale = Math.min(availW / pageW, availH / pageH)
    const clamped = Math.max(0.45, Math.min(2, Number(fitScale.toFixed(2))))
    onChangeZoom(clamped)
  }, [layoutConfig, onChangeZoom])

  useEffect(() => {
    if (fitRequestNonce > 0) {
      fitPageToContainer()
    }
  }, [fitRequestNonce, fitPageToContainer])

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
        const cssW = Math.floor(viewport.width)
        const cssH = Math.floor(viewport.height)
        canvas.width = Math.floor(viewport.width * dpr)
        canvas.height = Math.floor(viewport.height * dpr)
        canvas.style.width = `${cssW}px`
        canvas.style.height = `${cssH}px`
        setCanvasCssSize({ width: cssW, height: cssH })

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

  const commitPageInput = (): void => {
    if (effectiveNumPages === 0) return
    const parsed = parseInt(pageInput.trim(), 10)
    if (Number.isNaN(parsed)) {
      setPageInput(String(currentPage))
      return
    }
    const clamped = Math.max(1, Math.min(effectiveNumPages, parsed))
    onChangePage(clamped)
    setPageInput(String(clamped))
  }

  // Scroll do mouse sobre a área de preview altera a página (ou zoom com Ctrl)
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>): void => {
    if (effectiveNumPages === 0) return

    if (e.ctrlKey) {
      e.preventDefault()
      const delta = e.deltaY < 0 ? 0.1 : -0.1
      onChangeZoom(Math.max(0.45, Math.min(2, Number((zoom + delta).toFixed(2)))))
      return
    }

    if (effectiveNumPages <= 1) return

    e.preventDefault()
    const now = Date.now()
    if (now - lastWheelNavRef.current < 140) return
    lastWheelNavRef.current = now

    if (e.deltaY > 0 && currentPage < effectiveNumPages) {
      onChangePage(currentPage + 1)
    } else if (e.deltaY < 0 && currentPage > 1) {
      onChangePage(currentPage - 1)
    }
  }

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

  // Cálculo das guias de margem e cabeçalho (em px proporcionais ao canvas)
  const pageW = layoutConfig?.page.width ?? 595.28
  const pageH = layoutConfig?.page.height ?? 841.89
  const headerH = layoutConfig?.header.height ?? 130
  const marginTopBelowHeader = layoutConfig?.header.marginTopBelowHeader ?? 16
  const marginBottom = layoutConfig?.header.marginBottom ?? 20
  const marginLeft = layoutConfig?.header.marginLeft ?? 20
  const marginRight = layoutConfig?.header.marginRight ?? 20

  const isCoverPage = includeCover && currentPage === 1

  return (
    <section className="flex h-full flex-col bg-canvas-desk dark:bg-zinc-900">
      {/* Barra de controles do Preview */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-2 dark:border-zinc-800 dark:bg-zinc-950">
        {/* Esquerda: Âncoras + Navegação editável de página */}
        <div className="flex flex-wrap items-center gap-2.5">
          {(includeCover || hasTocAnchor || hasContentPages) && (
            <div className="inline-flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-zinc-800/90">
              {includeCover && (
                <button
                  type="button"
                  disabled={effectiveNumPages < 1}
                  onClick={() => onChangePage(1)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition disabled:opacity-40 ${
                    activeSection === 'cover' && effectiveNumPages > 0
                      ? 'bg-white font-semibold text-slate-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                      : 'font-medium text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  <span>Capa</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                </button>
              )}

              {hasTocAnchor && (
                <button
                  type="button"
                  disabled={effectiveNumPages < tocStartPage}
                  onClick={() => onChangePage(tocStartPage)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition disabled:opacity-40 ${
                    activeSection === 'toc' && effectiveNumPages > 0
                      ? 'bg-white font-semibold text-slate-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                      : 'font-medium text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  <span>Sumário</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                </button>
              )}

              <button
                type="button"
                disabled={!hasContentPages}
                onClick={() => onChangePage(firstContentPage)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  activeSection === 'content' && hasContentPages
                    ? 'bg-white font-semibold text-slate-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                    : 'font-medium text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                <span>Atos Oficiais</span>
                <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[11px] font-semibold text-blue-800 tabular-nums dark:bg-blue-900/60 dark:text-blue-200">
                  {documentsCount} {documentsCount === 1 ? 'ato' : 'atos'}
                </span>
              </button>
            </div>
          )}

          <div className="h-5 w-px bg-slate-200 dark:bg-zinc-800" />

          {/* Navegação com input editável */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Página anterior"
              onClick={() => onChangePage(Math.max(1, currentPage - 1))}
              disabled={currentPage <= 1 || effectiveNumPages === 0}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              title="Página anterior"
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-1.5 text-xs text-slate-600 tabular-nums dark:text-zinc-300">
              <span>Página</span>
              <input
                type="text"
                inputMode="numeric"
                value={effectiveNumPages > 0 ? pageInput : ''}
                disabled={effectiveNumPages === 0}
                onChange={(e) => setPageInput(e.target.value.replace(/[^0-9]/g, ''))}
                onBlur={commitPageInput}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    commitPageInput()
                    ;(e.target as HTMLInputElement).blur()
                  }
                }}
                aria-label="Número da página atual"
                className="h-7 w-11 rounded-md border border-slate-200 bg-white text-center text-xs font-semibold text-slate-900 tabular-nums transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none disabled:bg-slate-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
              />
              <span>de {effectiveNumPages || '—'}</span>
            </div>

            <button
              type="button"
              aria-label="Próxima página"
              onClick={() => onChangePage(Math.min(effectiveNumPages, currentPage + 1))}
              disabled={currentPage >= effectiveNumPages || effectiveNumPages === 0}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              title="Próxima página"
            >
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>

          {isGenerating && (
            <span
              role="status"
              aria-live="polite"
              className="text-xs font-medium text-blue-600 dark:text-blue-400"
            >
              Atualizando...
            </span>
          )}
        </div>

        {/* Direita: Zoom + Ajustar + Atualizar */}
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-zinc-800/90">
            <button
              type="button"
              aria-label="Diminuir zoom"
              onClick={() => onChangeZoom(Math.max(0.45, Number((zoom - 0.1).toFixed(2))))}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 hover:bg-white focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none dark:text-zinc-300 dark:hover:bg-zinc-700"
              title="Diminuir zoom (Ctrl+-)"
            >
              <Minus aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[42px] text-center text-xs font-semibold text-slate-700 tabular-nums dark:text-zinc-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label="Aumentar zoom"
              onClick={() => onChangeZoom(Math.min(2, Number((zoom + 0.1).toFixed(2))))}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 hover:bg-white focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none dark:text-zinc-300 dark:hover:bg-zinc-700"
              title="Aumentar zoom (Ctrl++)"
            >
              <Plus aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={fitPageToContainer}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            title="Ajustar página à tela (Ctrl+0)"
          >
            <Maximize2 aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
            Ajustar
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isGenerating}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            title="Atualizar pré-visualização (F5)"
          >
            <RefreshCw
              aria-hidden="true"
              className={`h-3.5 w-3.5 ${isGenerating ? 'motion-safe:animate-spin' : ''}`}
            />
            Atualizar
          </button>
        </div>
      </div>

      {/* Área do Canvas (scroll muda de página) */}
      <div
        ref={containerRef}
        onWheel={handleWheel}
        className="flex flex-1 items-start justify-center overflow-auto p-6"
      >
        {error || renderError ? (
          <div className="max-w-md rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
            <strong>Erro ao gerar pré-visualização:</strong> {error ?? renderError}
          </div>
        ) : effectiveNumPages > 0 ? (
          <div className="relative rounded-md shadow-xl ring-1 ring-slate-400/40 dark:ring-zinc-700">
            <canvas ref={canvasRef} className="block rounded-md bg-white" />

            {/* Guias de Margem e Cabeçalho (ContentBox) */}
            {showGuides && canvasCssSize && !isCoverPage && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{ width: canvasCssSize.width, height: canvasCssSize.height }}
              >
                {/* Limite inferior do cabeçalho */}
                <div
                  className="absolute right-0 left-0 border-b border-dashed border-red-500/80 bg-red-500/5"
                  style={{ top: 0, height: `${(headerH / pageH) * 100}%` }}
                >
                  <span className="absolute right-1 bottom-0.5 rounded bg-red-600/90 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                    Cabeçalho ({headerH} pt)
                  </span>
                </div>

                {/* Caixa útil (ContentBox) */}
                <div
                  className="absolute border border-dashed border-blue-600/85"
                  style={{
                    top: `${((headerH + marginTopBelowHeader) / pageH) * 100}%`,
                    bottom: `${(marginBottom / pageH) * 100}%`,
                    left: `${(marginLeft / pageW) * 100}%`,
                    right: `${(marginRight / pageW) * 100}%`
                  }}
                >
                  <span className="absolute top-0.5 left-1 rounded bg-blue-600/90 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                    Área Útil (ContentBox)
                  </span>
                </div>
              </div>
            )}
          </div>
        ) : isGenerating ? (
          <div className="flex flex-col items-center gap-3" role="status" aria-live="polite">
            <div className="aspect-[210/297] w-[420px] max-w-full motion-safe:animate-pulse rounded-md bg-white/85 p-8 shadow-xl ring-1 ring-slate-400/30 dark:bg-zinc-800/80 dark:ring-zinc-700">
              <div className="h-14 w-full rounded bg-slate-200/80 dark:bg-zinc-700/70" />
              <div className="mt-8 space-y-3">
                <div className="h-4 w-2/5 rounded bg-slate-200/80 dark:bg-zinc-700/70" />
                <div className="h-3 w-full rounded bg-slate-200/60 dark:bg-zinc-700/50" />
                <div className="h-3 w-5/6 rounded bg-slate-200/60 dark:bg-zinc-700/50" />
                <div className="h-3 w-4/6 rounded bg-slate-200/60 dark:bg-zinc-700/50" />
              </div>
            </div>
            <span className="text-xs font-medium text-slate-600 dark:text-zinc-400">
              Gerando pré-visualização do Boletim...
            </span>
          </div>
        ) : (
          <div className="mt-16 flex max-w-sm flex-col items-center rounded-xl border border-slate-300/80 bg-white/85 px-6 py-8 text-center shadow-xs dark:border-zinc-800 dark:bg-zinc-950/70">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">
              <FileText className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
              Nenhuma página para visualizar
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
              Adicione documentos PDF na fila à esquerda ou ative <strong>Capa</strong> /{' '}
              <strong>Sumário</strong> em <em>Configuração da Edição</em>.
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
