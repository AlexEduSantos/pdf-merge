/**
 * Metadados da edição do Boletim Oficial.
 */
export interface EditionMetadata {
  /** Número da edição (ex: "2001") */
  editionNumber: string
  /** Data de publicação em formato ISO (YYYY-MM-DD) */
  publicationDate: string
  /** Data formatada por extenso em português (editável manualmente) */
  formattedDate: string
  /** Texto do subtítulo exibido no cabeçalho das páginas internas */
  municipalityHeaderText: string
  /** Define se a página de Capa será incluída (padrão: true) */
  includeCover?: boolean
  /** Define se o Sumário dinâmico será incluído (padrão: true) */
  includeToc?: boolean
  /** Define se a edição é Complementar (adiciona "- Complementar" após o nº da edição) */
  isComplementary?: boolean
}

/**
 * Representa um documento PDF importado na fila de diagramação.
 */
export interface DocumentItem {
  /** Identificador único (UUID v4) na fila */
  id: string
  /** Caminho absoluto local do PDF original */
  filePath: string
  /** Nome original do arquivo (somente leitura) */
  fileName: string
  /** Título exibido no sumário (inicializado a partir do fileName sanitizado) */
  title: string
  /** Ementa ou resumo curto opcional exibido abaixo do título no sumário */
  description?: string
  /** Órgão ou seção (ex: "Poder Executivo", "Atos do Legislativo") */
  category: string
  /** Quantidade de páginas do PDF original (somente leitura) */
  pageCount: number
  /** Página inicial calculada no Boletim final */
  startPage?: number
  /** Página final calculada no Boletim final */
  endPage?: number
  /** Indica se o arquivo não foi encontrado no disco ao abrir um projeto */
  fileMissing?: boolean
}

/**
 * Estrutura serializada no arquivo de projeto local (.bo / legado .boletim.json).
 */
export interface BoletimProject {
  version: string
  createdAt?: string
  updatedAt?: string
  metadata: EditionMetadata
  documents: DocumentItem[]
  categoryOrder?: string[]
}

/**
 * Contrato oficial do `manifest.json` interno de um pacote portátil `.bo` (ZIP).
 */
export interface BoManifest {
  schemaVersion: 1
  appVersion: string
  createdAt: string
  updatedAt: string
  edition: {
    number: string
    dateISO: string
    dateFormatted: string
    municipalityHeaderText?: string
    includeCover: boolean
    includeToc: boolean
    isComplementary: boolean
  }
  categoryOrder?: string[]
  documents: Array<{
    id: string
    originalFileName: string
    title: string
    description?: string
    category: string
    pageCount: number
  }>
}

/**
 * Informações sobre um arquivo de auto-save de recuperação disponível na inicialização.
 */
export interface RecoveryInfo {
  exists: boolean
  editionNumber?: string
  updatedAt?: string
  documentCount?: number
}

/**
 * Resultado da exportação do pacote de diagnóstico offline (.zip).
 */
export interface DiagnosticExportResult {
  filePath: string
  includedFiles: string[]
}

/**
 * Metadados resumidos de um projeto recente lido do `manifest.json` sem extrair PDFs.
 */
export interface RecentProjectInfo {
  filePath: string
  exists: boolean
  editionNumber: string
  publicationDate?: string
  formattedDate?: string
  isComplementary: boolean
  documentCount: number
  totalPages: number
  updatedAt?: string
}

/**
 * Perfil de exportação do PDF final.
 * - `web`: Otimizado ~150 DPI (/ebook) para publicação no portal
 * - `print`: Alta qualidade 300 DPI (/printer) para impressão
 * - `compact`: Alta compressão progressiva garantindo arquivo final <= 15 MB
 */
export type ExportProfile = 'web' | 'print' | 'compact'

/**
 * Progresso emitido pelo Main Process durante a exportação final.
 */
export interface ExportProgress {
  stage: 'sanitizing' | 'composing' | 'optimizing' | 'done' | 'error'
  current: number
  total: number
  message: string
}

/**
 * Entrada de Sumário calculada após o layout em duas passadas.
 */
export interface TocEntry {
  documentId: string
  title: string
  description?: string
  category: string
  startPage: number
  endPage: number
}

/**
 * Resultado da abertura/seleção de arquivos PDF via diálogo nativo.
 */
export interface ImportedPdfInfo {
  /** UUID gerado ao copiar o PDF para a pasta de sessão (assets/<id>.pdf) */
  id?: string
  filePath: string
  fileName: string
  sanitizedTitle: string
  pageCount: number
}

/**
 * Configuração de estilo e posicionamento de um campo de texto no PDF.
 */
export interface TextPlacementConfig {
  x: number
  y: number
  fontSize: number
  color: string
  align?: 'left' | 'center' | 'right'
}

/**
 * Configuração geométrica e tipográfica carregada de layout.config.json.
 */
export interface LayoutConfig {
  page: {
    width: number
    height: number
  }
  header: {
    height: number
    marginTopBelowHeader: number
    marginBottom: number
    marginLeft: number
    marginRight: number
  }
  cover: {
    editionText: TextPlacementConfig
    dateText: TextPlacementConfig
  }
  contentHeader: {
    subtitleText: TextPlacementConfig
    pageNumberText: TextPlacementConfig
  }
  toc: {
    title: string
    titleFontSize: number
    categoryFontSize: number
    itemTitleFontSize: number
    itemDescriptionFontSize: number
    lineHeight: number
    categorySpacing: number
    itemSpacing: number
    color?: string
  }
}

/**
 * Lista padrão de categorias/órgãos do Boletim Oficial.
 */
export const DEFAULT_CATEGORIES: readonly string[] = [
  'Poder Executivo',
  'Atos do Legislativo',
  'Licitações e Contratos',
  'Recursos Humanos',
  'Editais e Comunicados'
] as const

/**
 * Preferência de tema da interface.
 */
export type ThemePreference = 'light' | 'dark' | 'system'

/**
 * Canais IPC tipados entre Main Process e Renderer Process.
 */
export const IPC_CHANNELS = {
  DIALOG_OPEN_PDF_FILES: 'dialog:openPdfFiles',
  DIALOG_REPLACE_PDF_FILE: 'dialog:replacePdfFile',
  PDF_INSPECT_FILES: 'pdf:inspectFiles',
  PROJECT_SAVE: 'project:save',
  PROJECT_LOAD: 'project:load',
  PROJECT_LOAD_BY_PATH: 'project:loadByPath',
  PROJECT_INSPECT_RECENT: 'project:inspectRecent',
  PROJECT_AUTOSAVE: 'project:autosave',
  PROJECT_CHECK_RECOVERY: 'project:checkRecovery',
  PROJECT_RESTORE_RECOVERY: 'project:restoreRecovery',
  PROJECT_DISCARD_RECOVERY: 'project:discardRecovery',
  PROJECT_OPEN_FROM_OS: 'project:openFromOs',
  PROJECT_CONSUME_INITIAL_OS_FILE: 'project:consumeInitialOsFile',
  PDF_GENERATE_PREVIEW: 'pdf:generatePreview',
  PDF_EXPORT_FINAL: 'pdf:exportFinal',
  PDF_CANCEL_EXPORT: 'pdf:cancelExport',
  PDF_EXPORT_PROGRESS: 'pdf:exportProgress',
  APP_QUIT: 'app:quit',
  APP_SET_DIRTY_STATE: 'app:setDirtyState',
  APP_REQUEST_SAVE_AND_QUIT: 'app:requestSaveAndQuit',
  WINDOW_SET_TITLEBAR_THEME: 'window:setTitleBarTheme',
  SYSTEM_CHECK_HEALTH: 'system:checkHealth',
  SYSTEM_OPEN_LOGS_FOLDER: 'system:openLogsFolder',
  SYSTEM_EXPORT_DIAGNOSTIC_ZIP: 'system:exportDiagnosticZip',
  LAYOUT_GET_CONFIG: 'layout:getConfig',
  LAYOUT_SAVE_CONFIG: 'layout:saveConfig',
  LAYOUT_REPLACE_TEMPLATE: 'layout:replaceTemplate'
} as const

export interface SystemHealthReport {
  appVersion: string
  ghostscriptAvailable: boolean
  ghostscriptPath: string
  coverTemplateAvailable: boolean
  coverTemplatePath: string
  headerTemplateAvailable: boolean
  headerTemplatePath: string
  layoutConfigAvailable: boolean
  layoutConfigPath: string
  logsPath: string
}

export interface ProjectSaveRequest {
  project: BoletimProject
  filePath?: string
  saveAs?: boolean
}

export interface ProjectSaveResult {
  canceled: boolean
  filePath?: string
}

export interface ProjectLoadResult {
  canceled: boolean
  filePath?: string
  project?: BoletimProject
}

export interface GeneratePreviewRequest {
  metadata: EditionMetadata
  documents: DocumentItem[]
}

export interface ExportFinalRequest {
  metadata: EditionMetadata
  documents: DocumentItem[]
  profile: ExportProfile
}

export interface ExportFinalResult {
  canceled: boolean
  filePath?: string
  usedGhostscript: boolean
  fileSizeBytes?: number
}

/**
 * API tipada exposta no Renderer via `contextBridge` (`window.boletimApi`).
 */
export interface BoletimIpcApi {
  openPdfFiles: () => Promise<ImportedPdfInfo[]>
  replacePdfFile: () => Promise<ImportedPdfInfo | null>
  inspectPdfFiles: (filePaths: string[]) => Promise<ImportedPdfInfo[]>
  saveProject: (request: ProjectSaveRequest) => Promise<ProjectSaveResult>
  loadProject: () => Promise<ProjectLoadResult>
  loadProjectByPath: (filePath: string) => Promise<ProjectLoadResult>
  inspectRecentProjects: (filePaths: string[]) => Promise<RecentProjectInfo[]>
  autosaveProject: (project: BoletimProject) => Promise<void>
  checkRecovery: () => Promise<RecoveryInfo>
  restoreRecovery: () => Promise<ProjectLoadResult>
  discardRecovery: () => Promise<void>
  consumeInitialOsFile: () => Promise<string | null>
  onOpenProjectFromOs: (callback: (filePath: string) => void) => () => void
  onRequestSaveAndQuit: (callback: () => void) => () => void
  generatePreview: (request: GeneratePreviewRequest) => Promise<Uint8Array>
  exportFinal: (request: ExportFinalRequest) => Promise<ExportFinalResult>
  cancelExport: () => Promise<void>
  onExportProgress: (callback: (progress: ExportProgress) => void) => () => void
  getPathForFile: (file: File) => string
  quitApp: () => Promise<void>
  setDirtyState: (isDirty: boolean) => Promise<void>
  setTitleBarTheme: (resolvedTheme: 'light' | 'dark') => Promise<void>
  checkSystemHealth: () => Promise<SystemHealthReport>
  openLogsFolder: () => Promise<void>
  exportDiagnosticZip: (project: BoletimProject) => Promise<DiagnosticExportResult>
  getLayoutConfig: () => Promise<LayoutConfig>
  saveLayoutConfig: (config: LayoutConfig) => Promise<void>
  replaceTemplate: (kind: 'cover' | 'header') => Promise<{ canceled: boolean; filePath?: string }>
}
