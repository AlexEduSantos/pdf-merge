import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { arrayMove } from '@dnd-kit/sortable'
import { CheckCircle2, Loader2, X } from 'lucide-react'
import {
  DEFAULT_CATEGORIES,
  type BoletimProject,
  type DocumentItem,
  type EditionMetadata,
  type ExportProfile,
  type ExportProgress,
  type ImportedPdfInfo,
  type ThemePreference
} from '@shared/types'
import { DocumentQueue } from './components/DocumentQueue'
import { LivePreview } from './components/LivePreview'
import { TopMenuBar } from './components/TopMenuBar'
import {
  buildMunicipalityHeaderText,
  computeQueuePagination,
  formatIsoDateToPortuguese,
  getTodayIsoDate,
  sortDocumentsByCategoryClient
} from './utils/boletimUtils'

function createInitialMetadata(): EditionMetadata {
  const publicationDate = getTodayIsoDate()
  const formattedDate = formatIsoDateToPortuguese(publicationDate)
  const editionNumber = '2001'
  return {
    editionNumber,
    publicationDate,
    formattedDate,
    municipalityHeaderText: buildMunicipalityHeaderText(formattedDate, editionNumber),
    includeCover: true,
    includeToc: true
  }
}

function toDocumentItems(items: ImportedPdfInfo[]): DocumentItem[] {
  return items.map((item) => ({
    id: crypto.randomUUID(),
    filePath: item.filePath,
    fileName: item.fileName,
    title: item.sanitizedTitle,
    description: '',
    category: DEFAULT_CATEGORIES[0],
    pageCount: item.pageCount,
    fileMissing: false
  }))
}

const THEME_STORAGE_KEY = 'boletim-theme-preference'

function getInitialTheme(): ThemePreference {
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
  if (stored === 'light' || stored === 'dark' || stored === 'system') {
    return stored
  }
  return 'system'
}

export function App(): React.JSX.Element {
  const [metadata, setMetadata] = useState<EditionMetadata>(createInitialMetadata)
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [projectFilePath, setProjectFilePath] = useState<string | undefined>(undefined)
  const [theme, setTheme] = useState<ThemePreference>(getInitialTheme)

  const [previewBytes, setPreviewBytes] = useState<Uint8Array | null>(null)
  const [isGeneratingPreview, setIsGeneratingPreview] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const previewRequestIdRef = useRef(0)

  const [isExporting, setIsExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null)
  const [statusBanner, setStatusBanner] = useState<string | null>(null)

  // Aplica o tema (light / dark / system) no <html> e na titleBarOverlay do Electron
  useEffect(() => {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')

    const applyTheme = (): void => {
      const resolved: 'light' | 'dark' =
        theme === 'system' ? (mediaQuery.matches ? 'dark' : 'light') : theme
      document.documentElement.classList.toggle('dark', resolved === 'dark')
      void window.boletimApi.setTitleBarTheme(resolved)
    }

    applyTheme()
    mediaQuery.addEventListener('change', applyTheme)
    return () => mediaQuery.removeEventListener('change', applyTheme)
  }, [theme])

  const includeCover = metadata.includeCover ?? true
  const includeToc = metadata.includeToc ?? true

  const pagination = useMemo(
    () => computeQueuePagination(documents, { includeCover, includeToc }),
    [documents, includeCover, includeToc]
  )

  const refreshPreview = useCallback(async () => {
    const requestId = ++previewRequestIdRef.current
    const hasAvailableDocs = pagination.documents.some((doc) => !doc.fileMissing)
    if (!includeCover && !includeToc && !hasAvailableDocs) {
      setPreviewError(null)
      setPreviewBytes(null)
      setIsGeneratingPreview(false)
      return
    }

    setIsGeneratingPreview(true)
    setPreviewError(null)
    try {
      const bytes = await window.boletimApi.generatePreview({
        metadata,
        documents: pagination.documents
      })
      if (requestId !== previewRequestIdRef.current) return
      setPreviewBytes(bytes.byteLength > 0 ? bytes : null)
    } catch (err) {
      if (requestId !== previewRequestIdRef.current) return
      console.error('[App] Falha ao gerar pré-visualização:', err)
      setPreviewError(err instanceof Error ? err.message : 'Falha ao gerar pré-visualização')
    } finally {
      if (requestId === previewRequestIdRef.current) {
        setIsGeneratingPreview(false)
      }
    }
  }, [metadata, pagination.documents, includeCover, includeToc])

  // Atualiza preview automaticamente com debounce ao alterar metadados ou documentos
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshPreview()
    }, 350)
    return () => window.clearTimeout(timer)
  }, [refreshPreview])

  // Escuta progresso de exportação do Main Process
  useEffect(() => {
    return window.boletimApi.onExportProgress((progress) => {
      setExportProgress(progress)
    })
  }, [])

  const handleDateChange = (isoDate: string): void => {
    const formatted = formatIsoDateToPortuguese(isoDate) || metadata.formattedDate
    setMetadata((prev) => ({
      ...prev,
      publicationDate: isoDate,
      formattedDate: formatted,
      municipalityHeaderText: buildMunicipalityHeaderText(formatted, prev.editionNumber)
    }))
  }

  const handleEditionChange = (editionNumber: string): void => {
    setMetadata((prev) => ({
      ...prev,
      editionNumber,
      municipalityHeaderText: buildMunicipalityHeaderText(prev.formattedDate, editionNumber)
    }))
  }

  const handleAddFilesClick = async (): Promise<void> => {
    const imported = await window.boletimApi.openPdfFiles()
    if (imported.length > 0) {
      setDocuments((prev) => [...prev, ...toDocumentItems(imported)])
    }
  }

  const handleDropFiles = async (filePaths: string[]): Promise<void> => {
    const imported = await window.boletimApi.inspectPdfFiles(filePaths)
    if (imported.length > 0) {
      setDocuments((prev) => [...prev, ...toDocumentItems(imported)])
    }
  }

  const handleReorder = (activeId: string, overId: string): void => {
    setDocuments((prev) => {
      const oldIndex = prev.findIndex((item) => item.id === activeId)
      const newIndex = prev.findIndex((item) => item.id === overId)
      if (oldIndex === -1 || newIndex === -1) return prev
      return arrayMove(prev, oldIndex, newIndex)
    })
  }

  const handleSortByCategory = (): void => {
    setDocuments((prev) => sortDocumentsByCategoryClient(prev, DEFAULT_CATEGORIES))
  }

  const handleUpdateDocument = (id: string, patch: Partial<DocumentItem>): void => {
    setDocuments((prev) => prev.map((doc) => (doc.id === id ? { ...doc, ...patch } : doc)))
  }

  const handleReplaceFile = async (id: string): Promise<void> => {
    const replacement = await window.boletimApi.replacePdfFile()
    if (!replacement) return
    setDocuments((prev) =>
      prev.map((doc) =>
        doc.id === id
          ? {
              ...doc,
              filePath: replacement.filePath,
              fileName: replacement.fileName,
              pageCount: replacement.pageCount,
              fileMissing: false
            }
          : doc
      )
    )
  }

  const handleRemoveDocument = (id: string): void => {
    setDocuments((prev) => prev.filter((doc) => doc.id !== id))
  }

  const handleNewProject = useCallback((): void => {
    if (
      documents.length > 0 &&
      !window.confirm('Iniciar um novo projeto? Os documentos atuais da fila serão removidos.')
    ) {
      return
    }
    setMetadata(createInitialMetadata())
    setDocuments([])
    setProjectFilePath(undefined)
    setStatusBanner('Novo projeto iniciado.')
  }, [documents.length])

  const handleSaveProject = useCallback(async (): Promise<void> => {
    const project: BoletimProject = {
      version: '1.0.0',
      metadata,
      documents: pagination.documents,
      categoryOrder: [...DEFAULT_CATEGORIES]
    }
    const result = await window.boletimApi.saveProject({
      project,
      filePath: projectFilePath
    })
    if (!result.canceled && result.filePath) {
      setProjectFilePath(result.filePath)
      setStatusBanner(`Projeto salvo em: ${result.filePath}`)
    }
  }, [metadata, pagination.documents, projectFilePath])

  const handleOpenProject = useCallback(async (): Promise<void> => {
    const result = await window.boletimApi.loadProject()
    if (result.canceled || !result.project) return

    setMetadata({
      ...result.project.metadata,
      includeCover: result.project.metadata.includeCover ?? true,
      includeToc: result.project.metadata.includeToc ?? true
    })
    setDocuments(result.project.documents)
    setProjectFilePath(result.filePath)

    const missingCount = result.project.documents.filter((d) => d.fileMissing).length
    if (missingCount > 0) {
      setStatusBanner(
        `Projeto carregado. Atenção: ${missingCount} arquivo(s) PDF não foram encontrados no disco.`
      )
    } else {
      setStatusBanner(`Projeto carregado: ${result.filePath}`)
    }
  }, [])

  const handleExportPdf = async (profile: ExportProfile): Promise<void> => {
    setIsExporting(true)
    setExportProgress({
      stage: 'sanitizing',
      current: 0,
      total: documents.length,
      message: 'Iniciando exportação...'
    })
    try {
      const result = await window.boletimApi.exportFinal({
        metadata,
        documents: pagination.documents,
        profile
      })
      if (!result.canceled && result.filePath) {
        const gsNote = result.usedGhostscript
          ? ''
          : ' (sem Ghostscript: composição direta pdf-lib)'
        setStatusBanner(`PDF exportado com sucesso${gsNote}: ${result.filePath}`)
      }
    } catch (err) {
      setStatusBanner(
        `Erro ao exportar PDF: ${err instanceof Error ? err.message : 'Erro desconhecido'}`
      )
    } finally {
      setIsExporting(false)
      setExportProgress(null)
    }
  }

  // Atalhos de teclado do menu Arquivos (Ctrl+N, Ctrl+O, Ctrl+S)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (!(event.ctrlKey || event.metaKey)) return
      const key = event.key.toLowerCase()
      if (key === 'n') {
        event.preventDefault()
        handleNewProject()
      } else if (key === 'o') {
        event.preventDefault()
        void handleOpenProject()
      } else if (key === 's') {
        event.preventDefault()
        void handleSaveProject()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleNewProject, handleOpenProject, handleSaveProject])

  return (
    <div className="flex h-screen flex-col bg-slate-100 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      <TopMenuBar
        editionNumber={metadata.editionNumber}
        projectFilePath={projectFilePath}
        hasDocuments={documents.length > 0}
        isExporting={isExporting}
        theme={theme}
        onChangeTheme={setTheme}
        onNewProject={handleNewProject}
        onOpenProject={() => void handleOpenProject()}
        onSaveProject={() => void handleSaveProject()}
        onExportPdf={(profile) => void handleExportPdf(profile)}
        onQuit={() => void window.boletimApi.quitApp()}
      />

      {statusBanner && (
        <div className="flex items-center justify-between border-b border-blue-200 bg-blue-50 px-4 py-2 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-200">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" />
            {statusBanner}
          </span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="rounded p-0.5 text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-blue-900/60"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Split Workspace: Configuração + Fila à esquerda | Preview à direita */}
      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
        <div className="min-h-0 lg:col-span-5 xl:col-span-5">
          <DocumentQueue
            metadata={metadata}
            onChangeMetadata={setMetadata}
            onDateChange={handleDateChange}
            onEditionChange={handleEditionChange}
            documents={pagination.documents}
            includeCover={includeCover}
            includeToc={includeToc}
            tocPageCount={pagination.tocPageCount}
            totalPages={pagination.totalPages}
            onAddFilesClick={() => void handleAddFilesClick()}
            onDropFiles={(paths) => void handleDropFiles(paths)}
            onReorder={handleReorder}
            onSortByCategory={handleSortByCategory}
            onUpdateDocument={handleUpdateDocument}
            onReplaceFile={(id) => void handleReplaceFile(id)}
            onRemoveDocument={handleRemoveDocument}
          />
        </div>

        <div className="min-h-0 lg:col-span-7 xl:col-span-7">
          <LivePreview
            pdfBytes={previewBytes}
            isGenerating={isGeneratingPreview}
            error={previewError}
            includeCover={includeCover}
            tocPageCount={pagination.tocPageCount}
            onRefresh={() => void refreshPreview()}
          />
        </div>
      </main>

      {/* Modal de Progresso de Exportação */}
      {isExporting && exportProgress && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:border dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-blue-700 dark:text-blue-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                Exportando Boletim Oficial
              </h3>
            </div>
            <p className="mt-3 text-xs text-slate-600 dark:text-zinc-400">
              {exportProgress.message}
            </p>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-zinc-800">
              <div
                className="h-full bg-blue-700 transition-all duration-300 dark:bg-blue-500"
                style={{
                  width: `${
                    exportProgress.total > 0
                      ? Math.min(100, Math.round((exportProgress.current / exportProgress.total) * 100))
                      : 50
                  }%`
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
