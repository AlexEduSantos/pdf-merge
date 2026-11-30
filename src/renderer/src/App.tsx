import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { arrayMove } from '@dnd-kit/sortable'
import { CheckCircle2, Loader2, X } from 'lucide-react'
import {
  DEFAULT_CATEGORIES,
  type BoletimProject,
  type DocumentItem,
  type EditionMetadata,
  type ExportProfile,
  type ExportProgress,
  type ImportedPdfInfo
} from '@shared/types'
import { DocumentQueue } from './components/DocumentQueue'
import { HeaderBar } from './components/HeaderBar'
import { LivePreview } from './components/LivePreview'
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
    municipalityHeaderText: buildMunicipalityHeaderText(formattedDate, editionNumber)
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

export function App(): React.JSX.Element {
  const [metadata, setMetadata] = useState<EditionMetadata>(createInitialMetadata)
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [projectFilePath, setProjectFilePath] = useState<string | undefined>(undefined)
  const [exportProfile, setExportProfile] = useState<ExportProfile>('web')

  const [previewBytes, setPreviewBytes] = useState<Uint8Array | null>(null)
  const [isGeneratingPreview, setIsGeneratingPreview] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)

  const [isExporting, setIsExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null)
  const [statusBanner, setStatusBanner] = useState<string | null>(null)

  const pagination = useMemo(() => computeQueuePagination(documents), [documents])

  const refreshPreview = useCallback(async () => {
    setIsGeneratingPreview(true)
    setPreviewError(null)
    try {
      const bytes = await window.boletimApi.generatePreview({
        metadata,
        documents: pagination.documents
      })
      setPreviewBytes(bytes)
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'Falha ao gerar pré-visualização')
    } finally {
      setIsGeneratingPreview(false)
    }
  }, [metadata, pagination.documents])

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

  const handleSaveProject = async (): Promise<void> => {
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
  }

  const handleOpenProject = async (): Promise<void> => {
    const result = await window.boletimApi.loadProject()
    if (result.canceled || !result.project) return

    setMetadata(result.project.metadata)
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
  }

  const handleExportPdf = async (): Promise<void> => {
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
        profile: exportProfile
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

  return (
    <div className="flex h-screen flex-col bg-slate-100 text-slate-900">
      <HeaderBar
        metadata={metadata}
        onChangeMetadata={setMetadata}
        onDateChange={handleDateChange}
        onEditionChange={handleEditionChange}
        exportProfile={exportProfile}
        onChangeExportProfile={setExportProfile}
        onOpenProject={() => void handleOpenProject()}
        onSaveProject={() => void handleSaveProject()}
        onExportPdf={() => void handleExportPdf()}
        isExporting={isExporting}
        hasDocuments={documents.length > 0}
        projectFilePath={projectFilePath}
      />

      {statusBanner && (
        <div className="flex items-center justify-between border-b border-blue-200 bg-blue-50 px-4 py-2 text-xs text-blue-900">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-700" />
            {statusBanner}
          </span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="rounded p-0.5 text-blue-700 hover:bg-blue-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Split Workspace: Fila à esquerda | Preview à direita */}
      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
        <div className="min-h-0 lg:col-span-5 xl:col-span-5">
          <DocumentQueue
            documents={pagination.documents}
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
            tocPageCount={pagination.tocPageCount}
            onRefresh={() => void refreshPreview()}
          />
        </div>
      </main>

      {/* Modal de Progresso de Exportação */}
      {isExporting && exportProgress && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-blue-700" />
              <h3 className="text-sm font-bold text-slate-900">Exportando Boletim Oficial</h3>
            </div>
            <p className="mt-3 text-xs text-slate-600">{exportProgress.message}</p>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full bg-blue-700 transition-all duration-300"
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
