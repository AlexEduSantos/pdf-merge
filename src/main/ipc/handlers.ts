import AdmZip from 'adm-zip'
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import { basename, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import {
  BoletimProject,
  DiagnosticExportResult,
  ExportFinalRequest,
  ExportFinalResult,
  GeneratePreviewRequest,
  ImportedPdfInfo,
  IPC_CHANNELS,
  LayoutConfig,
  ProjectLoadResult,
  ProjectSaveRequest,
  ProjectSaveResult,
  RecentProjectInfo,
  RecoveryInfo,
  SystemHealthReport
} from '@shared/types'
import {
  composeBoletimPdf,
  exportBoletimPdf,
  getLayoutConfigPath,
  getTemplatePath,
  loadLayoutConfig
} from '../pdf/composer'
import { optimizePdfForProfile } from '../pdf/optimizer'
import { ExportCanceledError, sanitizePdf } from '../pdf/sanitizer'
import { writeFileAtomic } from '../utils/atomicWrite'
import {
  buildBoManifest,
  cleanupSessionDirs,
  copyPdfToSession,
  createSessionDir,
  inspectRecoveryFile,
  loadBoPackage,
  readBoManifestOnly,
  saveBoPackage
} from '../utils/boPackage'
import { inspectPdfFile } from '../utils/fileSanitizer'
import { getGhostscriptPath, hasGhostscriptBinary } from '../utils/ghostscript'
import { getLogsDirectory, logger } from '../utils/logger'
import { assertAllowedExtension, hasAllowedExtension } from '../utils/pathGuard'
import {
  getLastExportDir,
  getLastImportDir,
  getLastProjectDir,
  rememberLastExportDir,
  rememberLastImportDir,
  rememberLastProjectDir
} from '../utils/userPrefs'

const previewSanitizedCache = new Map<string, { mtimeMs: number; sanitizedPath: string }>()
const previewCacheDir = join(os.tmpdir(), 'boletim-preview-cache')

let windowIsDirty = false
let activeSessionDir: string | null = null
let pendingOsFilePath: string | null = null
let activeExportController: AbortController | null = null

export function getDirtyState(): boolean {
  return windowIsDirty
}

export function setDirtyState(dirty: boolean): void {
  windowIsDirty = dirty
}

export function setPendingOsFile(filePath: string | null): void {
  pendingOsFilePath = filePath
}

function getOrCreateSessionDir(): string {
  if (!activeSessionDir || !existsSync(activeSessionDir)) {
    activeSessionDir = createSessionDir()
  }
  return activeSessionDir
}

function getRecoveryFilePath(): string {
  const dir = join(app.getPath('userData'), 'recovery')
  mkdirSync(dir, { recursive: true })
  return join(dir, 'autosave.bo')
}

function removeRecoveryFile(): void {
  try {
    const recoveryPath = join(app.getPath('userData'), 'recovery', 'autosave.bo')
    if (existsSync(recoveryPath)) {
      rmSync(recoveryPath, { force: true })
    }
  } catch {
    // ignora falha de remoção
  }
}

export function cleanupOnCleanQuit(): void {
  removeRecoveryFile()
  cleanupSessionDirs()
  try {
    if (existsSync(previewCacheDir)) {
      rmSync(previewCacheDir, { recursive: true, force: true })
    }
  } catch {
    // ignora falha de limpeza de cache
  }
}

async function resolveSanitizedPathsForPreview(
  docs: GeneratePreviewRequest['documents']
): Promise<Record<string, string>> {
  const resolved: Record<string, string> = {}
  if (!hasGhostscriptBinary()) {
    return resolved
  }

  mkdirSync(previewCacheDir, { recursive: true })
  for (const doc of docs) {
    const stat = statSync(doc.filePath)
    const cached = previewSanitizedCache.get(doc.filePath)
    if (cached && cached.mtimeMs === stat.mtimeMs && existsSync(cached.sanitizedPath)) {
      resolved[doc.id] = cached.sanitizedPath
    } else {
      const { sanitizedPath } = await sanitizePdf(doc.filePath, previewCacheDir)
      previewSanitizedCache.set(doc.filePath, { mtimeMs: stat.mtimeMs, sanitizedPath })
      resolved[doc.id] = sanitizedPath
    }
  }
  return resolved
}

/**
 * Inspeciona PDFs de origem e copia cada arquivo imediatamente para a pasta de sessão
 * (`os.tmpdir()/boletim-session-<id>/assets/<uuid>.pdf`), isolando a edição de mudanças no Explorer.
 */
async function importAndIsolatePdfFiles(filePaths: string[]): Promise<ImportedPdfInfo[]> {
  const sessionDir = getOrCreateSessionDir()
  const results: ImportedPdfInfo[] = []
  for (const filePath of filePaths) {
    if (!hasAllowedExtension(filePath, ['.pdf']) || !existsSync(filePath)) {
      continue
    }
    const info = await inspectPdfFile(filePath)
    const { id, sessionFilePath } = copyPdfToSession(filePath, sessionDir)
    results.push({
      ...info,
      id,
      filePath: sessionFilePath
    })
  }
  return results
}

function loadProjectFileFromDisk(filePath: string): ProjectLoadResult {
  assertAllowedExtension(filePath, ['.bo', '.json'])
  if (!existsSync(filePath)) {
    return { canceled: true }
  }

  if (filePath.toLowerCase().endsWith('.bo')) {
    const { project, sessionDir } = loadBoPackage(filePath)
    activeSessionDir = sessionDir
    return {
      canceled: false,
      filePath,
      project
    }
  }

  // Retrocompatibilidade com projetos legados `.boletim.json`
  const raw = readFileSync(filePath, 'utf-8')
  const parsed = JSON.parse(raw) as BoletimProject
  const sessionDir = createSessionDir()
  activeSessionDir = sessionDir

  const migratedDocuments = parsed.documents.map((doc) => {
    if (doc.filePath && existsSync(doc.filePath) && hasAllowedExtension(doc.filePath, ['.pdf'])) {
      const { sessionFilePath } = copyPdfToSession(doc.filePath, sessionDir, doc.id)
      return {
        ...doc,
        filePath: sessionFilePath,
        fileMissing: false
      }
    }
    return {
      ...doc,
      fileMissing: true
    }
  })

  return {
    canceled: false,
    filePath,
    project: {
      ...parsed,
      documents: migratedDocuments
    }
  }
}

function inspectRecentProjectPath(filePath: string): RecentProjectInfo {
  const fallbackName = basename(filePath).replace(/\.(bo|boletim\.json|json)$/i, '')
  if (!hasAllowedExtension(filePath, ['.bo', '.json']) || !existsSync(filePath)) {
    return {
      filePath,
      exists: false,
      editionNumber: fallbackName,
      isComplementary: false,
      documentCount: 0,
      totalPages: 0
    }
  }

  try {
    if (filePath.toLowerCase().endsWith('.bo')) {
      const manifest = readBoManifestOnly(filePath)
      if (manifest) {
        const docPages = manifest.documents.reduce((acc, doc) => acc + (doc.pageCount || 0), 0)
        const coverPages = manifest.edition.includeCover ? 1 : 0
        const tocPages = manifest.edition.includeToc && manifest.documents.length > 0 ? 1 : 0
        return {
          filePath,
          exists: true,
          editionNumber: manifest.edition.number || fallbackName,
          publicationDate: manifest.edition.dateISO,
          formattedDate: manifest.edition.dateFormatted,
          isComplementary: Boolean(manifest.edition.isComplementary),
          documentCount: manifest.documents.length,
          totalPages: coverPages + tocPages + docPages,
          updatedAt: manifest.updatedAt
        }
      }
    } else {
      const raw = readFileSync(filePath, 'utf-8')
      const parsed = JSON.parse(raw) as Partial<BoletimProject>
      const docs = Array.isArray(parsed.documents) ? parsed.documents : []
      const docPages = docs.reduce((acc, doc) => acc + (doc.pageCount || 0), 0)
      const includeCover = parsed.metadata?.includeCover ?? true
      const includeToc = parsed.metadata?.includeToc ?? true
      return {
        filePath,
        exists: true,
        editionNumber: parsed.metadata?.editionNumber || fallbackName,
        publicationDate: parsed.metadata?.publicationDate,
        formattedDate: parsed.metadata?.formattedDate,
        isComplementary: Boolean(parsed.metadata?.isComplementary),
        documentCount: docs.length,
        totalPages: (includeCover ? 1 : 0) + (includeToc && docs.length > 0 ? 1 : 0) + docPages,
        updatedAt: parsed.updatedAt
      }
    }
  } catch {
    // fallback silencioso abaixo
  }

  return {
    filePath,
    exists: true,
    editionNumber: fallbackName,
    isComplementary: false,
    documentCount: 0,
    totalPages: 0
  }
}

function getParentWindow(sender: Electron.WebContents): BrowserWindow | undefined {
  return BrowserWindow.fromWebContents(sender) ?? undefined
}

function buildSystemHealthReport(): SystemHealthReport {
  const gsPath = getGhostscriptPath()
  const layoutPath = getLayoutConfigPath()

  let coverPath = ''
  let coverOk = false
  try {
    coverPath = getTemplatePath('capa-template.pdf')
    coverOk = existsSync(coverPath)
  } catch (err) {
    coverPath = err instanceof Error ? err.message : 'assets/templates/capa-template.pdf'
  }

  let headerPath = ''
  let headerOk = false
  try {
    headerPath = getTemplatePath('cabecalho-template.pdf')
    headerOk = existsSync(headerPath)
  } catch (err) {
    headerPath = err instanceof Error ? err.message : 'assets/templates/cabecalho-template.pdf'
  }

  return {
    appVersion: app.getVersion(),
    ghostscriptAvailable: hasGhostscriptBinary(),
    ghostscriptPath: gsPath,
    coverTemplateAvailable: coverOk,
    coverTemplatePath: coverPath,
    headerTemplateAvailable: headerOk,
    headerTemplatePath: headerPath,
    layoutConfigAvailable: existsSync(layoutPath),
    layoutConfigPath: layoutPath,
    logsPath: getLogsDirectory()
  }
}

/**
 * Registra todos os handlers IPC tipados no Main Process.
 */
export function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.DIALOG_OPEN_PDF_FILES, async (event) => {
    const win = getParentWindow(event.sender)
    const lastImportDir = getLastImportDir()
    const options: Electron.OpenDialogOptions = {
      title: 'Selecionar Atos Oficiais (PDF)',
      ...(lastImportDir ? { defaultPath: lastImportDir } : {}),
      filters: [{ name: 'Documentos PDF', extensions: ['pdf'] }],
      properties: ['openFile', 'multiSelections']
    }
    const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)

    if (result.canceled || result.filePaths.length === 0) {
      return []
    }

    rememberLastImportDir(result.filePaths[0])
    return importAndIsolatePdfFiles(result.filePaths)
  })

  ipcMain.handle(IPC_CHANNELS.DIALOG_REPLACE_PDF_FILE, async (event) => {
    const win = getParentWindow(event.sender)
    const lastImportDir = getLastImportDir()
    const options: Electron.OpenDialogOptions = {
      title: 'Substituir Arquivo PDF',
      ...(lastImportDir ? { defaultPath: lastImportDir } : {}),
      filters: [{ name: 'Documento PDF', extensions: ['pdf'] }],
      properties: ['openFile']
    }
    const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)

    if (result.canceled || result.filePaths.length === 0) {
      return null
    }

    rememberLastImportDir(result.filePaths[0])
    const imported = await importAndIsolatePdfFiles([result.filePaths[0]])
    return imported[0] ?? null
  })

  ipcMain.handle(IPC_CHANNELS.PDF_INSPECT_FILES, async (_event, filePaths: string[]) => {
    if (!Array.isArray(filePaths)) return []
    const safePaths = filePaths.filter((p) => hasAllowedExtension(p, ['.pdf']))
    if (safePaths.length > 0) {
      rememberLastImportDir(safePaths[0])
    }
    return importAndIsolatePdfFiles(safePaths)
  })

  ipcMain.handle(
    IPC_CHANNELS.PROJECT_SAVE,
    async (event, request: ProjectSaveRequest): Promise<ProjectSaveResult> => {
      let targetPath = request.filePath

      // Se o projeto veio de um legado `.json`, força o diálogo para salvar como `.bo`
      const isLegacyJson = Boolean(targetPath && !targetPath.toLowerCase().endsWith('.bo'))

      if (!targetPath || request.saveAs || isLegacyJson) {
        const win = getParentWindow(event.sender)
        const edition = request.project.metadata.editionNumber || 'rascunho'
        const lastProjectDir = getLastProjectDir()
        const defaultFileName = `edicao_${edition}.bo`
        const options: Electron.SaveDialogOptions = {
          title: 'Salvar Projeto do Boletim Oficial (.bo)',
          defaultPath: lastProjectDir ? join(lastProjectDir, defaultFileName) : defaultFileName,
          filters: [{ name: 'Projeto Boletim Oficial (.bo)', extensions: ['bo'] }]
        }
        const dialogResult = win
          ? await dialog.showSaveDialog(win, options)
          : await dialog.showSaveDialog(options)

        if (dialogResult.canceled || !dialogResult.filePath) {
          return { canceled: true }
        }
        targetPath = dialogResult.filePath
      }

      if (!targetPath.toLowerCase().endsWith('.bo')) {
        targetPath = `${targetPath}.bo`
      }

      assertAllowedExtension(targetPath, ['.bo'])
      saveBoPackage(request.project, targetPath, app.getVersion())
      rememberLastProjectDir(targetPath)
      removeRecoveryFile()
      logger.info('project', 'Projeto .bo salvo com escrita atômica', { targetPath })
      return { canceled: false, filePath: targetPath }
    }
  )

  ipcMain.handle(IPC_CHANNELS.PROJECT_LOAD, async (event): Promise<ProjectLoadResult> => {
    const win = getParentWindow(event.sender)
    const lastProjectDir = getLastProjectDir()
    const options: Electron.OpenDialogOptions = {
      title: 'Abrir Projeto do Boletim Oficial',
      ...(lastProjectDir ? { defaultPath: lastProjectDir } : {}),
      filters: [
        { name: 'Projeto Boletim Oficial (.bo)', extensions: ['bo'] },
        { name: 'Projeto Legado (.boletim.json)', extensions: ['boletim.json', 'json'] }
      ],
      properties: ['openFile']
    }
    const dialogResult = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)

    if (dialogResult.canceled || dialogResult.filePaths.length === 0) {
      return { canceled: true }
    }

    const filePath = dialogResult.filePaths[0]
    rememberLastProjectDir(filePath)
    logger.info('project', 'Carregando projeto do disco', { filePath })
    return loadProjectFileFromDisk(filePath)
  })

  ipcMain.handle(
    IPC_CHANNELS.PROJECT_LOAD_BY_PATH,
    async (_event, filePath: string): Promise<ProjectLoadResult> => {
      assertAllowedExtension(filePath, ['.bo', '.json'])
      rememberLastProjectDir(filePath)
      logger.info('project', 'Carregando projeto por caminho direto', { filePath })
      return loadProjectFileFromDisk(filePath)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.PROJECT_INSPECT_RECENT,
    (_event, filePaths: string[]): RecentProjectInfo[] => {
      if (!Array.isArray(filePaths)) return []
      return filePaths
        .filter((p): p is string => typeof p === 'string' && p.length > 0)
        .slice(0, 10)
        .map((p) => inspectRecentProjectPath(p))
    }
  )

  ipcMain.handle(IPC_CHANNELS.PROJECT_AUTOSAVE, (_event, project: BoletimProject) => {
    const recoveryPath = getRecoveryFilePath()
    saveBoPackage(project, recoveryPath, app.getVersion())
    logger.info('recovery', 'Auto-save gravado', { recoveryPath })
  })

  ipcMain.handle(IPC_CHANNELS.PROJECT_CHECK_RECOVERY, (): RecoveryInfo => {
    const recoveryPath = join(app.getPath('userData'), 'recovery', 'autosave.bo')
    return inspectRecoveryFile(recoveryPath)
  })

  ipcMain.handle(IPC_CHANNELS.PROJECT_RESTORE_RECOVERY, (): ProjectLoadResult => {
    const recoveryPath = join(app.getPath('userData'), 'recovery', 'autosave.bo')
    if (!existsSync(recoveryPath)) {
      return { canceled: true }
    }
    const { project, sessionDir } = loadBoPackage(recoveryPath)
    activeSessionDir = sessionDir
    removeRecoveryFile()
    logger.info('recovery', 'Sessão restaurada a partir de autosave.bo')
    return {
      canceled: false,
      project
    }
  })

  ipcMain.handle(IPC_CHANNELS.PROJECT_DISCARD_RECOVERY, () => {
    removeRecoveryFile()
    logger.info('recovery', 'Auto-save descartado pelo usuário')
  })

  ipcMain.handle(IPC_CHANNELS.PROJECT_CONSUME_INITIAL_OS_FILE, (): string | null => {
    const file = pendingOsFilePath
    pendingOsFilePath = null
    if (file && hasAllowedExtension(file, ['.bo']) && existsSync(file)) {
      return file
    }
    return null
  })

  ipcMain.handle(
    IPC_CHANNELS.PDF_GENERATE_PREVIEW,
    async (_event, request: GeneratePreviewRequest): Promise<Uint8Array> => {
      const startedAt = Date.now()
      const availableDocs = request.documents.filter(
        (doc) =>
          !doc.fileMissing &&
          hasAllowedExtension(doc.filePath, ['.pdf']) &&
          existsSync(doc.filePath)
      )
      const includeCover = request.metadata.includeCover ?? true
      const includeToc = request.metadata.includeToc ?? true

      logger.info('preview', 'Iniciando geração de preview', {
        docCount: availableDocs.length,
        includeCover,
        includeToc
      })

      if (!includeCover && !includeToc && availableDocs.length === 0) {
        return new Uint8Array(0)
      }

      try {
        const resolvedFilePaths = await resolveSanitizedPathsForPreview(availableDocs)

        const composedBytes = await composeBoletimPdf({
          metadata: request.metadata,
          documents: availableDocs,
          resolvedFilePaths
        })

        if (!hasGhostscriptBinary()) {
          logger.info('preview', 'Preview gerado (sem Ghostscript)', {
            bytes: composedBytes.byteLength,
            ms: Date.now() - startedAt
          })
          return composedBytes
        }

        mkdirSync(previewCacheDir, { recursive: true })
        const id = randomUUID().slice(0, 8)
        const rawPreviewPath = join(previewCacheDir, `preview-raw-${id}.pdf`)
        const optPreviewPath = join(previewCacheDir, `preview-opt-${id}.pdf`)
        try {
          writeFileSync(rawPreviewPath, composedBytes)
          await optimizePdfForProfile(rawPreviewPath, optPreviewPath, 'web')
          const optimizedBytes = new Uint8Array(readFileSync(optPreviewPath))
          logger.info('preview', 'Preview gerado e otimizado', {
            rawBytes: composedBytes.byteLength,
            optBytes: optimizedBytes.byteLength,
            ms: Date.now() - startedAt
          })
          return optimizedBytes
        } finally {
          rmSync(rawPreviewPath, { force: true })
          rmSync(optPreviewPath, { force: true })
        }
      } catch (error) {
        logger.error('preview', 'Erro ao gerar preview', error)
        throw error
      }
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.PDF_EXPORT_FINAL,
    async (event, request: ExportFinalRequest): Promise<ExportFinalResult> => {
      const win = getParentWindow(event.sender)
      const edition = request.metadata.editionNumber || 'final'
      const lastExportDir = getLastExportDir()
      const defaultFileName = `Boletim_Oficial_Edicao_${edition}.pdf`
      const options: Electron.SaveDialogOptions = {
        title: 'Exportar Boletim Oficial (PDF)',
        defaultPath: lastExportDir ? join(lastExportDir, defaultFileName) : defaultFileName,
        filters: [{ name: 'Documento PDF', extensions: ['pdf'] }]
      }
      const dialogResult = win
        ? await dialog.showSaveDialog(win, options)
        : await dialog.showSaveDialog(options)

      if (dialogResult.canceled || !dialogResult.filePath) {
        return { canceled: true, usedGhostscript: false }
      }

      let outputPath = dialogResult.filePath
      if (!outputPath.toLowerCase().endsWith('.pdf')) {
        outputPath = `${outputPath}.pdf`
      }
      assertAllowedExtension(outputPath, ['.pdf'])

      const availableDocs = request.documents.filter(
        (doc) =>
          !doc.fileMissing &&
          hasAllowedExtension(doc.filePath, ['.pdf']) &&
          existsSync(doc.filePath)
      )
      const usedGhostscript = hasGhostscriptBinary()

      const controller = new AbortController()
      activeExportController = controller

      try {
        await exportBoletimPdf({
          metadata: request.metadata,
          documents: availableDocs,
          outputPath,
          profile: request.profile,
          skipGhostscript: !usedGhostscript,
          signal: controller.signal,
          onProgress: (progress) => {
            event.sender.send(IPC_CHANNELS.PDF_EXPORT_PROGRESS, progress)
          }
        })

        rememberLastExportDir(outputPath)
        const fileSizeBytes = existsSync(outputPath) ? statSync(outputPath).size : undefined

        logger.info('export', 'Boletim Oficial exportado com sucesso', {
          outputPath,
          profile: request.profile,
          usedGhostscript,
          fileSizeBytes
        })

        return {
          canceled: false,
          filePath: outputPath,
          usedGhostscript,
          fileSizeBytes
        }
      } catch (error) {
        if (error instanceof ExportCanceledError) {
          logger.info('export', 'Exportação cancelada pelo operador')
          return { canceled: true, usedGhostscript }
        }
        logger.error('export', 'Falha na exportação do PDF', error)
        throw error
      } finally {
        if (activeExportController === controller) {
          activeExportController = null
        }
      }
    }
  )

  ipcMain.handle(IPC_CHANNELS.PDF_CANCEL_EXPORT, () => {
    if (activeExportController) {
      logger.warn('export', 'Cancelamento de exportação solicitado via UI')
      activeExportController.abort()
    }
  })

  ipcMain.handle(IPC_CHANNELS.APP_QUIT, (event) => {
    const win = getParentWindow(event.sender)
    if (win) {
      win.close()
    } else {
      app.quit()
    }
  })

  ipcMain.handle(IPC_CHANNELS.APP_SET_DIRTY_STATE, (_event, isDirty: boolean) => {
    windowIsDirty = Boolean(isDirty)
  })

  ipcMain.handle(
    IPC_CHANNELS.WINDOW_SET_TITLEBAR_THEME,
    (event, _resolvedTheme: 'light' | 'dark') => {
      const win = getParentWindow(event.sender)
      if (!win || process.platform !== 'win32') return
      win.setTitleBarOverlay({
        color: '#18202c',
        symbolColor: '#e2e8f0',
        height: 34
      })
    }
  )

  ipcMain.handle(IPC_CHANNELS.SYSTEM_CHECK_HEALTH, (): SystemHealthReport => {
    return buildSystemHealthReport()
  })

  ipcMain.handle(IPC_CHANNELS.SYSTEM_OPEN_LOGS_FOLDER, async () => {
    const logsDir = getLogsDirectory()
    await shell.openPath(logsDir)
  })

  ipcMain.handle(
    IPC_CHANNELS.SYSTEM_EXPORT_DIAGNOSTIC_ZIP,
    (_event, project: BoletimProject): DiagnosticExportResult => {
      const zip = new AdmZip()
      const includedFiles: string[] = []

      // 1. Arquivos de log recentes (main.log, renderer.log e rotacionados)
      const logsDir = getLogsDirectory()
      if (existsSync(logsDir)) {
        for (const entry of readdirSync(logsDir)) {
          const full = join(logsDir, entry)
          if (statSync(full).isFile() && entry.includes('.log')) {
            zip.addLocalFile(full, 'logs', basename(full))
            includedFiles.push(`logs/${basename(full)}`)
          }
        }
      }

      // 2. Informações do sistema (sem dados sensíveis)
      const health = buildSystemHealthReport()
      const systemInfo = {
        exportedAt: new Date().toISOString(),
        appVersion: app.getVersion(),
        platform: process.platform,
        osRelease: os.release(),
        osVersion: typeof os.version === 'function' ? os.version() : os.release(),
        arch: process.arch,
        electronVersion: process.versions.electron,
        nodeVersion: process.versions.node,
        ghostscript: {
          available: health.ghostscriptAvailable,
          path: health.ghostscriptPath
        },
        templates: {
          coverAvailable: health.coverTemplateAvailable,
          coverPath: health.coverTemplatePath,
          headerAvailable: health.headerTemplateAvailable,
          headerPath: health.headerTemplatePath,
          layoutConfigAvailable: health.layoutConfigAvailable,
          layoutConfigPath: health.layoutConfigPath
        }
      }
      zip.addFile(
        'system-info.json',
        Buffer.from(JSON.stringify(systemInfo, null, 2), 'utf-8')
      )
      includedFiles.push('system-info.json')

      // 3. Apenas o manifest.json atual (SEM os PDFs anexados, preservando sigilo)
      const manifest = buildBoManifest(project, app.getVersion())
      zip.addFile('manifest.json', Buffer.from(JSON.stringify(manifest, null, 2), 'utf-8'))
      includedFiles.push('manifest.json')

      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
      const desktopDir = app.getPath('desktop')
      const outPath = join(desktopDir, `boletim-diagnostico-${stamp}.zip`)

      writeFileAtomic(outPath, zip.toBuffer())
      logger.info('diagnostic', 'Pacote de diagnóstico exportado na Área de Trabalho', {
        outPath,
        includedFiles
      })

      return { filePath: outPath, includedFiles }
    }
  )

  ipcMain.handle(IPC_CHANNELS.LAYOUT_GET_CONFIG, (): LayoutConfig => {
    return loadLayoutConfig()
  })

  ipcMain.handle(IPC_CHANNELS.LAYOUT_SAVE_CONFIG, (_event, config: LayoutConfig) => {
    const configPath = getLayoutConfigPath()
    assertAllowedExtension(configPath, ['.json'])
    writeFileAtomic(configPath, Buffer.from(JSON.stringify(config, null, 2), 'utf-8'))
    logger.info('layout', 'Configuração de layout atualizada com escrita atômica', { configPath })
  })

  ipcMain.handle(
    IPC_CHANNELS.LAYOUT_REPLACE_TEMPLATE,
    async (
      event,
      kind: 'cover' | 'header'
    ): Promise<{ canceled: boolean; filePath?: string }> => {
      const win = getParentWindow(event.sender)
      const targetName = kind === 'cover' ? 'capa-template.pdf' : 'cabecalho-template.pdf'
      const options: Electron.OpenDialogOptions = {
        title:
          kind === 'cover'
            ? 'Selecionar novo Template de Capa (PDF)'
            : 'Selecionar novo Template de Cabeçalho (PDF)',
        filters: [{ name: 'Documento PDF', extensions: ['pdf'] }],
        properties: ['openFile']
      }
      const result = win
        ? await dialog.showOpenDialog(win, options)
        : await dialog.showOpenDialog(options)

      if (result.canceled || result.filePaths.length === 0) {
        return { canceled: true }
      }

      const sourcePath = result.filePaths[0]
      assertAllowedExtension(sourcePath, ['.pdf'])

      const targetPath = getTemplatePath(targetName)
      copyFileSync(sourcePath, targetPath)
      logger.info('layout', `Template ${targetName} substituído`, {
        source: sourcePath,
        target: targetPath
      })
      return { canceled: false, filePath: targetPath }
    }
  )
}
