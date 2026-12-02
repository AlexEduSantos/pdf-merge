import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { arrayMove } from '@dnd-kit/sortable'
import { AlertTriangle, CheckCircle2, Loader2, RotateCcw, X } from 'lucide-react'
import {
  DEFAULT_CATEGORIES,
  type BoletimProject,
  type DocumentItem,
  type EditionMetadata,
  type ExportProfile,
  type ExportProgress,
  type ImportedPdfInfo,
  type LayoutConfig,
  type RecoveryInfo,
  type SystemHealthReport,
  type ThemePreference
} from '@shared/types'
import {
  AboutModal,
  CategoriesModal,
  GuideModal,
  HealthModal,
  LayoutModal,
  ShortcutsModal,
  type ActiveModal
} from './components/AppModals'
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

const THEME_STORAGE_KEY = 'boletim-theme-preference'
const RECENT_PROJECTS_KEY = 'boletim-recent-projects'
const CATEGORIES_STORAGE_KEY = 'boletim-categories-order'
const MAX_HISTORY = 40

function createInitialMetadata(editionNumber = '2001'): EditionMetadata {
  const publicationDate = getTodayIsoDate()
  const formattedDate = formatIsoDateToPortuguese(publicationDate)
  return {
    editionNumber,
    publicationDate,
    formattedDate,
    municipalityHeaderText: buildMunicipalityHeaderText(formattedDate, editionNumber, false),
    includeCover: true,
    includeToc: true,
    isComplementary: false
  }
}

function getNextEditionNumber(current: string): string {
  const parsed = parseInt(current.trim(), 10)
  if (!Number.isNaN(parsed) && parsed > 0) {
    return String(parsed + 1)
  }
  return '2001'
}

function getInitialTheme(): ThemePreference {
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
  if (stored === 'light' || stored === 'dark' || stored === 'system') {
    return stored
  }
  return 'light'
}

function getInitialRecentProjects(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_PROJECTS_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function getInitialCategories(): string[] {
  try {
    const raw = window.localStorage.getItem(CATEGORIES_STORAGE_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : null
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    }
  } catch {
    // fallback
  }
  return [...DEFAULT_CATEGORIES]
}

function toDocumentItems(items: ImportedPdfInfo[], defaultCategory: string): DocumentItem[] {
  return items.map((item) => ({
    id: item.id ?? crypto.randomUUID(),
    filePath: item.filePath,
    fileName: item.fileName,
    title: item.sanitizedTitle,
    description: '',
    category: defaultCategory,
    pageCount: item.pageCount,
    fileMissing: false
  }))
}

export function App(): React.JSX.Element {
  const [metadata, setMetadata] = useState<EditionMetadata>(() => createInitialMetadata())
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [categories, setCategories] = useState<string[]>(getInitialCategories)
  const [projectFilePath, setProjectFilePath] = useState<string | undefined>(undefined)
  const [recentProjects, setRecentProjects] = useState<string[]>(getInitialRecentProjects)
  const [isDirty, setIsDirty] = useState(false)
  const [theme, setTheme] = useState<ThemePreference>(getInitialTheme)

  // Histórico Desfazer / Refazer para alterações na fila
  const [pastDocs, setPastDocs] = useState<DocumentItem[][]>([])
  const [futureDocs, setFutureDocs] = useState<DocumentItem[][]>([])

  // Preview e navegação controlada
  const [previewBytes, setPreviewBytes] = useState<Uint8Array | null>(null)
  const [isGeneratingPreview, setIsGeneratingPreview] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [zoom, setZoom] = useState(0.9)
  const [showGuides, setShowGuides] = useState(false)
  const [fitRequestNonce, setFitRequestNonce] = useState(0)
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null)
  const previewRequestIdRef = useRef(0)

  // Layout config e modais
  const [layoutConfig, setLayoutConfig] = useState<LayoutConfig | null>(null)
  const [activeModal, setActiveModal] = useState<ActiveModal>(null)
  const [healthReport, setHealthReport] = useState<SystemHealthReport | null>(null)

  // Exportação, recuperação e banner
  const [isExporting, setIsExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null)
  const [statusBanner, setStatusBanner] = useState<string | null>(null)
  const [recoveryInfo, setRecoveryInfo] = useState<RecoveryInfo | null>(null)
  const createdAtRef = useRef<string>(new Date().toISOString())

  const includeCover = metadata.includeCover ?? true
  const includeToc = metadata.includeToc ?? true

  const pagination = useMemo(
    () => computeQueuePagination(documents, { includeCover, includeToc }),
    [documents, includeCover, includeToc]
  )

  const missingFilesCount = useMemo(
    () => documents.filter((d) => d.fileMissing).length,
    [documents]
  )

  // Carrega layout.config.json inicial (para guias de margem e modal de layout)
  useEffect(() => {
    void window.boletimApi
      .getLayoutConfig()
      .then(setLayoutConfig)
      .catch(() => {
        // Ignora erro se indisponível
      })
  }, [])

  // Sincroniza estado de alterações não salvas com o Main Process (alerta ao fechar janela)
  useEffect(() => {
    void window.boletimApi.setDirtyState(isDirty)
  }, [isDirty])

  // Auto-save silencioso com debounce de 5 segundos quando houver alterações pendentes
  useEffect(() => {
    if (!isDirty) return
    const timer = window.setTimeout(() => {
      const snapshot: BoletimProject = {
        version: '1.0.0',
        createdAt: createdAtRef.current,
        metadata,
        documents: pagination.documents,
        categoryOrder: [...categories]
      }
      void window.boletimApi.autosaveProject(snapshot).catch((err) => {
        console.error('[App] Falha no auto-save:', err)
      })
    }, 5000)
    return () => window.clearTimeout(timer)
  }, [isDirty, metadata, pagination.documents, categories])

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

  const recordRecentProject = useCallback((filePath: string) => {
    setRecentProjects((prev) => {
      const updated = [filePath, ...prev.filter((p) => p !== filePath)].slice(0, 5)
      window.localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(updated))
      return updated
    })
  }, [])

  const clearRecentProjects = useCallback(() => {
    setRecentProjects([])
    window.localStorage.removeItem(RECENT_PROJECTS_KEY)
  }, [])

  // Helper para mutar documentos registrando histórico Undo/Redo e dirty
  const commitDocuments = useCallback((updater: (prev: DocumentItem[]) => DocumentItem[]) => {
    setDocuments((prev) => {
      const next = updater(prev)
      if (next === prev) return prev
      setPastDocs((history) => [...history.slice(-(MAX_HISTORY - 1)), prev])
      setFutureDocs([])
      setIsDirty(true)
      return next
    })
  }, [])

  const handleUndo = useCallback(() => {
    setPastDocs((past) => {
      if (past.length === 0) return past
      const previous = past[past.length - 1]
      setDocuments((curr) => {
        setFutureDocs((future) => [curr, ...future.slice(0, MAX_HISTORY - 1)])
        return previous
      })
      setIsDirty(true)
      return past.slice(0, -1)
    })
  }, [])

  const handleRedo = useCallback(() => {
    setFutureDocs((future) => {
      if (future.length === 0) return future
      const next = future[0]
      setDocuments((curr) => {
        setPastDocs((past) => [...past.slice(-(MAX_HISTORY - 1)), curr])
        return next
      })
      setIsDirty(true)
      return future.slice(1)
    })
  }, [])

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

  const handleChangeMetadata = useCallback((updated: EditionMetadata) => {
    setMetadata(updated)
    setIsDirty(true)
  }, [])

  const handleDateChange = useCallback((isoDate: string) => {
    setMetadata((prev) => {
      const formatted = formatIsoDateToPortuguese(isoDate) || prev.formattedDate
      return {
        ...prev,
        publicationDate: isoDate,
        formattedDate: formatted,
        municipalityHeaderText: buildMunicipalityHeaderText(
          formatted,
          prev.editionNumber,
          prev.isComplementary ?? false
        )
      }
    })
    setIsDirty(true)
  }, [])

  const handleEditionChange = useCallback((editionNumber: string) => {
    setMetadata((prev) => ({
      ...prev,
      editionNumber,
      municipalityHeaderText: buildMunicipalityHeaderText(
        prev.formattedDate,
        editionNumber,
        prev.isComplementary ?? false
      )
    }))
    setIsDirty(true)
  }, [])

  const handleAddFilesClick = useCallback(async () => {
    const imported = await window.boletimApi.openPdfFiles()
    if (imported.length > 0) {
      const defaultCat = categories[0] ?? DEFAULT_CATEGORIES[0]
      commitDocuments((prev) => [...prev, ...toDocumentItems(imported, defaultCat)])
    }
  }, [categories, commitDocuments])

  const handleDropFiles = useCallback(
    async (filePaths: string[]) => {
      const imported = await window.boletimApi.inspectPdfFiles(filePaths)
      if (imported.length > 0) {
        const defaultCat = categories[0] ?? DEFAULT_CATEGORIES[0]
        commitDocuments((prev) => [...prev, ...toDocumentItems(imported, defaultCat)])
      }
    },
    [categories, commitDocuments]
  )

  const handleReorder = useCallback(
    (activeId: string, overId: string) => {
      commitDocuments((prev) => {
        const oldIndex = prev.findIndex((item) => item.id === activeId)
        const newIndex = prev.findIndex((item) => item.id === overId)
        if (oldIndex === -1 || newIndex === -1) return prev
        return arrayMove(prev, oldIndex, newIndex)
      })
    },
    [commitDocuments]
  )

  const handleSortByCategory = useCallback(() => {
    commitDocuments((prev) => sortDocumentsByCategoryClient(prev, categories))
  }, [categories, commitDocuments])

  const handleClearQueue = useCallback(() => {
    if (documents.length === 0) return
    if (!window.confirm('Remover todos os PDFs da fila? (Os dados da edição serão mantidos)')) {
      return
    }
    commitDocuments(() => [])
    setSelectedDocumentId(null)
  }, [documents.length, commitDocuments])

  const handleUpdateDocument = useCallback(
    (id: string, patch: Partial<DocumentItem>) => {
      commitDocuments((prev) => prev.map((doc) => (doc.id === id ? { ...doc, ...patch } : doc)))
    },
    [commitDocuments]
  )

  const handleReplaceFile = useCallback(
    async (id: string) => {
      const replacement = await window.boletimApi.replacePdfFile()
      if (!replacement) return
      commitDocuments((prev) =>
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
    },
    [commitDocuments]
  )

  const handleRelocateMissingFiles = useCallback(async () => {
    const missing = documents.filter((d) => d.fileMissing)
    if (missing.length === 0) {
      setStatusBanner('Todos os arquivos PDF da fila estão localizados normalmente no disco.')
      return
    }
    let relocated = 0
    for (const doc of missing) {
      const replacement = await window.boletimApi.replacePdfFile()
      if (!replacement) break
      commitDocuments((prev) =>
        prev.map((item) =>
          item.id === doc.id
            ? {
                ...item,
                filePath: replacement.filePath,
                fileName: replacement.fileName,
                pageCount: replacement.pageCount,
                fileMissing: false
              }
            : item
        )
      )
      relocated += 1
    }
    if (relocated > 0) {
      setStatusBanner(`${relocated} arquivo(s) ausente(s) relocado(s) com sucesso.`)
    }
  }, [documents, commitDocuments])

  const handleRemoveDocument = useCallback(
    (id: string) => {
      commitDocuments((prev) => prev.filter((doc) => doc.id !== id))
      setSelectedDocumentId((prev) => (prev === id ? null : prev))
    },
    [commitDocuments]
  )

  // Ao clicar em um documento da fila, navega para a 1ª página do arquivo no preview
  const handleSelectDocument = useCallback((doc: DocumentItem) => {
    setSelectedDocumentId(doc.id)
    if (doc.startPage && doc.startPage >= 1) {
      setCurrentPage(doc.startPage)
    }
  }, [])

  const applyLoadedProject = useCallback(
    (loaded: BoletimProject, filePath?: string, markDirty = false) => {
      const isComplementary = loaded.metadata.isComplementary ?? false
      createdAtRef.current = loaded.createdAt ?? new Date().toISOString()
      setMetadata({
        ...loaded.metadata,
        includeCover: loaded.metadata.includeCover ?? true,
        includeToc: loaded.metadata.includeToc ?? true,
        isComplementary
      })
      setDocuments(loaded.documents)
      if (loaded.categoryOrder && loaded.categoryOrder.length > 0) {
        setCategories(loaded.categoryOrder)
      }
      setPastDocs([])
      setFutureDocs([])
      setSelectedDocumentId(null)
      setCurrentPage(1)
      setProjectFilePath(filePath)
      setIsDirty(markDirty)
      setRecoveryInfo(null)
      if (filePath) {
        recordRecentProject(filePath)
      }

      const missingCount = loaded.documents.filter((d) => d.fileMissing).length
      if (missingCount > 0) {
        setStatusBanner(
          `Projeto carregado. Atenção: ${missingCount} arquivo(s) PDF não foram encontrados no disco.`
        )
      } else if (markDirty) {
        setStatusBanner('Sessão anterior restaurada. Lembre-se de salvar o projeto (.bo).')
      } else {
        setStatusBanner(`Projeto carregado: ${filePath ?? ''}`)
      }
    },
    [recordRecentProject]
  )

  const handleNewProject = useCallback((): void => {
    if (
      isDirty &&
      !window.confirm('Existem alterações não salvas. Deseja iniciar uma nova edição em branco?')
    ) {
      return
    }
    const nextEdition = getNextEditionNumber(metadata.editionNumber)
    createdAtRef.current = new Date().toISOString()
    setMetadata(createInitialMetadata(nextEdition))
    setDocuments([])
    setPastDocs([])
    setFutureDocs([])
    setSelectedDocumentId(null)
    setCurrentPage(1)
    setProjectFilePath(undefined)
    setIsDirty(false)
    setStatusBanner(`Nova edição iniciada (Edição nº ${nextEdition}).`)
  }, [isDirty, metadata.editionNumber])

  const handleSaveProject = useCallback(
    async (saveAs = false): Promise<boolean> => {
      const project: BoletimProject = {
        version: '1.0.0',
        createdAt: createdAtRef.current,
        metadata,
        documents: pagination.documents,
        categoryOrder: [...categories]
      }
      const result = await window.boletimApi.saveProject({
        project,
        filePath: projectFilePath,
        saveAs
      })
      if (!result.canceled && result.filePath) {
        setProjectFilePath(result.filePath)
        setIsDirty(false)
        setRecoveryInfo(null)
        recordRecentProject(result.filePath)
        setStatusBanner(`Projeto salvo em: ${result.filePath}`)
        return true
      }
      return false
    },
    [metadata, pagination.documents, categories, projectFilePath, recordRecentProject]
  )

  const handleOpenProject = useCallback(async (): Promise<void> => {
    if (
      isDirty &&
      !window.confirm('Existem alterações não salvas. Deseja descartá-las e abrir outro projeto?')
    ) {
      return
    }
    const result = await window.boletimApi.loadProject()
    if (result.canceled || !result.project) return
    applyLoadedProject(result.project, result.filePath)
  }, [isDirty, applyLoadedProject])

  const handleOpenRecentProject = useCallback(
    async (filePath: string): Promise<void> => {
      if (
        isDirty &&
        !window.confirm('Existem alterações não salvas. Deseja descartá-las e abrir outro projeto?')
      ) {
        return
      }
      const result = await window.boletimApi.loadProjectByPath(filePath)
      if (result.canceled || !result.project) {
        setStatusBanner(`Arquivo de projeto não encontrado: ${filePath}`)
        return
      }
      applyLoadedProject(result.project, result.filePath)
    },
    [isDirty, applyLoadedProject]
  )

  const handleExportPdf = useCallback(
    async (profile: ExportProfile): Promise<void> => {
      if (documents.length === 0 || isExporting) return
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
    },
    [documents.length, isExporting, metadata, pagination.documents]
  )

  const handleOpenHealthModal = useCallback(async () => {
    setHealthReport(null)
    setActiveModal('health')
    try {
      const report = await window.boletimApi.checkSystemHealth()
      setHealthReport(report)
    } catch (err) {
      console.error('[App] Falha ao verificar integridade:', err)
    }
  }, [])

  const handleExportDiagnosticZip = useCallback(async () => {
    try {
      const project: BoletimProject = {
        version: '1.0.0',
        createdAt: createdAtRef.current,
        metadata,
        documents: pagination.documents,
        categoryOrder: [...categories]
      }
      const result = await window.boletimApi.exportDiagnosticZip(project)
      setStatusBanner(
        `Pacote de diagnóstico exportado na Área de Trabalho (${result.includedFiles.length} arquivos): ${result.filePath}`
      )
    } catch (err) {
      setStatusBanner(
        `Erro ao gerar pacote de diagnóstico: ${err instanceof Error ? err.message : 'Erro desconhecido'}`
      )
    }
  }, [metadata, pagination.documents, categories])

  const handleRestoreRecovery = useCallback(async () => {
    const result = await window.boletimApi.restoreRecovery()
    if (!result.canceled && result.project) {
      applyLoadedProject(result.project, undefined, true)
    } else {
      setRecoveryInfo(null)
    }
  }, [applyLoadedProject])

  const handleDiscardRecovery = useCallback(async () => {
    await window.boletimApi.discardRecovery()
    setRecoveryInfo(null)
  }, [])

  // Verifica auto-save de recuperação e arquivo `.bo` recebido via duplo clique na inicialização
  useEffect(() => {
    let active = true
    void (async () => {
      const initialOsFile = await window.boletimApi.consumeInitialOsFile()
      if (!active) return
      if (initialOsFile) {
        const loaded = await window.boletimApi.loadProjectByPath(initialOsFile)
        if (active && !loaded.canceled && loaded.project) {
          applyLoadedProject(loaded.project, loaded.filePath)
          return
        }
      }

      const recovery = await window.boletimApi.checkRecovery()
      if (active && recovery.exists) {
        setRecoveryInfo(recovery)
      }
    })()
    return () => {
      active = false
    }
  }, [applyLoadedProject])

  // Escuta abertura de `.bo` por duplo clique quando o app já está aberto (second-instance)
  useEffect(() => {
    return window.boletimApi.onOpenProjectFromOs((filePath) => {
      void handleOpenRecentProject(filePath)
    })
  }, [handleOpenRecentProject])

  // Escuta pedido de "Salvar" vindo do diálogo nativo de fechamento da janela
  useEffect(() => {
    return window.boletimApi.onRequestSaveAndQuit(() => {
      void (async () => {
        const saved = await handleSaveProject(false)
        if (saved) {
          await window.boletimApi.setDirtyState(false)
          await window.boletimApi.quitApp()
        }
      })()
    })
  }, [handleSaveProject])

  const coverPages = includeCover ? 1 : 0
  const tocStartPage = coverPages + 1
  const firstContentPage = coverPages + pagination.tocPageCount + 1

  // Atalhos globais de teclado
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null
      const isEditingField =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable

      if (event.key === 'F5') {
        event.preventDefault()
        void refreshPreview()
        return
      }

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
        void handleSaveProject(event.shiftKey)
      } else if (key === 'i') {
        event.preventDefault()
        void handleAddFilesClick()
      } else if (key === 'e') {
        event.preventDefault()
        void handleExportPdf(event.shiftKey ? 'print' : 'web')
      } else if (key === 'z' && !isEditingField) {
        event.preventDefault()
        handleUndo()
      } else if (key === 'y' && !isEditingField) {
        event.preventDefault()
        handleRedo()
      } else if (key === '1' && includeCover) {
        event.preventDefault()
        setCurrentPage(1)
      } else if (key === '2' && includeToc) {
        event.preventDefault()
        setCurrentPage(tocStartPage)
      } else if (key === '3' && documents.length > 0) {
        event.preventDefault()
        setCurrentPage(firstContentPage)
      } else if (key === '+' || key === '=') {
        event.preventDefault()
        setZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))))
      } else if (key === '-') {
        event.preventDefault()
        setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))
      } else if (key === '0') {
        event.preventDefault()
        setFitRequestNonce((n) => n + 1)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    refreshPreview,
    handleNewProject,
    handleOpenProject,
    handleSaveProject,
    handleAddFilesClick,
    handleExportPdf,
    handleUndo,
    handleRedo,
    includeCover,
    includeToc,
    tocStartPage,
    firstContentPage,
    documents.length
  ])

  return (
    <div className="flex h-screen flex-col bg-slate-100 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      <TopMenuBar
        editionNumber={metadata.editionNumber}
        projectFilePath={projectFilePath}
        isDirty={isDirty}
        hasDocuments={documents.length > 0}
        missingFilesCount={missingFilesCount}
        isExporting={isExporting}
        includeCover={includeCover}
        includeToc={includeToc}
        canUndo={pastDocs.length > 0}
        canRedo={futureDocs.length > 0}
        showGuides={showGuides}
        recentProjects={recentProjects}
        theme={theme}
        onChangeTheme={setTheme}
        onNewProject={handleNewProject}
        onOpenProject={() => void handleOpenProject()}
        onOpenRecentProject={(fp) => void handleOpenRecentProject(fp)}
        onClearRecentProjects={clearRecentProjects}
        onSaveProject={() => void handleSaveProject(false)}
        onSaveProjectAs={() => void handleSaveProject(true)}
        onAddPdfs={() => void handleAddFilesClick()}
        onRelocateMissingFiles={() => void handleRelocateMissingFiles()}
        onExportPdf={(profile) => void handleExportPdf(profile)}
        onQuit={() => void window.boletimApi.quitApp()}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSortByCategory={handleSortByCategory}
        onClearQueue={handleClearQueue}
        onOpenCategoriesModal={() => setActiveModal('categories')}
        onOpenLayoutModal={() => setActiveModal('layout')}
        onJumpToCover={() => setCurrentPage(1)}
        onJumpToToc={() => setCurrentPage(tocStartPage)}
        onJumpToFirstAct={() => setCurrentPage(firstContentPage)}
        onZoomIn={() => setZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))))}
        onZoomOut={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
        onFitToScreen={() => setFitRequestNonce((n) => n + 1)}
        onZoomReset100={() => setZoom(1)}
        onToggleGuides={() => setShowGuides((g) => !g)}
        onRefreshPreview={() => void refreshPreview()}
        onOpenShortcutsModal={() => setActiveModal('shortcuts')}
        onOpenGuideModal={() => setActiveModal('guide')}
        onOpenHealthModal={() => void handleOpenHealthModal()}
        onExportDiagnosticZip={() => void handleExportDiagnosticZip()}
        onOpenLogsFolder={() => void window.boletimApi.openLogsFolder()}
        onOpenAboutModal={() => setActiveModal('about')}
      />

      {recoveryInfo?.exists && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            Sessão anterior interrompida detectada (Edição {recoveryInfo.editionNumber || '—'} •{' '}
            {recoveryInfo.documentCount ?? 0} ato(s)). Deseja restaurar?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRestoreRecovery()}
              className="inline-flex items-center gap-1 rounded-md bg-amber-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-800"
            >
              <RotateCcw className="h-3 w-3" />
              Restaurar sessão
            </button>
            <button
              type="button"
              onClick={() => void handleDiscardRecovery()}
              className="rounded-md border border-amber-400/70 px-2.5 py-1 text-[11px] font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-200 dark:hover:bg-amber-900/50"
            >
              Descartar
            </button>
          </div>
        </div>
      )}

      {statusBanner && (
        <div className="flex items-center justify-between border-b border-blue-200 bg-blue-50 px-4 py-1.5 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-200">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-blue-700 dark:text-blue-400" />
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
        <div className="min-h-0 lg:col-span-5 xl:col-span-4">
          <DocumentQueue
            metadata={metadata}
            onChangeMetadata={handleChangeMetadata}
            onDateChange={handleDateChange}
            onEditionChange={handleEditionChange}
            documents={pagination.documents}
            categories={categories}
            selectedDocumentId={selectedDocumentId}
            onSelectDocument={handleSelectDocument}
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

        <div className="min-h-0 lg:col-span-7 xl:col-span-8">
          <LivePreview
            pdfBytes={previewBytes}
            isGenerating={isGeneratingPreview}
            error={previewError}
            includeCover={includeCover}
            tocPageCount={pagination.tocPageCount}
            documentsCount={documents.length}
            currentPage={currentPage}
            onChangePage={setCurrentPage}
            zoom={zoom}
            onChangeZoom={setZoom}
            showGuides={showGuides}
            layoutConfig={layoutConfig}
            fitRequestNonce={fitRequestNonce}
            onRefresh={() => void refreshPreview()}
          />
        </div>
      </main>

      {/* Modais dos menus Editar / Ajuda */}
      {activeModal === 'categories' && (
        <CategoriesModal
          categories={categories}
          onSave={(updated) => {
            setCategories(updated)
            window.localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(updated))
            setIsDirty(true)
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'layout' && layoutConfig && (
        <LayoutModal
          initialConfig={layoutConfig}
          onSaved={(updated) => {
            setLayoutConfig(updated)
            void refreshPreview()
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'shortcuts' && <ShortcutsModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'guide' && <GuideModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'health' && (
        <HealthModal
          report={healthReport}
          onOpenLogs={() => void window.boletimApi.openLogsFolder()}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'about' && (
        <AboutModal
          version={healthReport?.appVersion ?? '1.0.0'}
          onClose={() => setActiveModal(null)}
        />
      )}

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
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => void window.boletimApi.cancelExport()}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Cancelar Exportação
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
