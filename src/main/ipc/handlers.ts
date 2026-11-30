import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { randomUUID } from 'crypto'
import {
  BoletimProject,
  ExportFinalRequest,
  ExportFinalResult,
  GeneratePreviewRequest,
  ImportedPdfInfo,
  IPC_CHANNELS,
  ProjectLoadResult,
  ProjectSaveRequest,
  ProjectSaveResult
} from '@shared/types'
import { composeBoletimPdf, exportBoletimPdf } from '../pdf/composer'
import { optimizePdfForProfile } from '../pdf/optimizer'
import { sanitizePdf } from '../pdf/sanitizer'
import { inspectPdfFile } from '../utils/fileSanitizer'
import { hasGhostscriptBinary } from '../utils/ghostscript'
import { logger } from '../utils/logger'

const previewSanitizedCache = new Map<string, { mtimeMs: number; sanitizedPath: string }>()
const previewCacheDir = join(tmpdir(), 'boletim-preview-cache')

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

async function inspectManyPdfFiles(filePaths: string[]): Promise<ImportedPdfInfo[]> {
  const results: ImportedPdfInfo[] = []
  for (const filePath of filePaths) {
    if (!filePath.toLowerCase().endsWith('.pdf') || !existsSync(filePath)) {
      continue
    }
    const info = await inspectPdfFile(filePath)
    results.push(info)
  }
  return results
}

function getParentWindow(sender: Electron.WebContents): BrowserWindow | undefined {
  return BrowserWindow.fromWebContents(sender) ?? undefined
}

/**
 * Registra todos os handlers IPC tipados no Main Process.
 */
export function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.DIALOG_OPEN_PDF_FILES, async (event) => {
    const win = getParentWindow(event.sender)
    const options: Electron.OpenDialogOptions = {
      title: 'Selecionar Atos Oficiais (PDF)',
      filters: [{ name: 'Documentos PDF', extensions: ['pdf'] }],
      properties: ['openFile', 'multiSelections']
    }
    const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)

    if (result.canceled || result.filePaths.length === 0) {
      return []
    }

    return inspectManyPdfFiles(result.filePaths)
  })

  ipcMain.handle(IPC_CHANNELS.DIALOG_REPLACE_PDF_FILE, async (event) => {
    const win = getParentWindow(event.sender)
    const options: Electron.OpenDialogOptions = {
      title: 'Substituir Arquivo PDF',
      filters: [{ name: 'Documento PDF', extensions: ['pdf'] }],
      properties: ['openFile']
    }
    const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)

    if (result.canceled || result.filePaths.length === 0) {
      return null
    }

    return inspectPdfFile(result.filePaths[0])
  })

  ipcMain.handle(IPC_CHANNELS.PDF_INSPECT_FILES, async (_event, filePaths: string[]) => {
    return inspectManyPdfFiles(filePaths)
  })

  ipcMain.handle(
    IPC_CHANNELS.PROJECT_SAVE,
    async (event, request: ProjectSaveRequest): Promise<ProjectSaveResult> => {
      let targetPath = request.filePath

      if (!targetPath || request.saveAs) {
        const win = getParentWindow(event.sender)
        const edition = request.project.metadata.editionNumber || 'rascunho'
        const options: Electron.SaveDialogOptions = {
          title: 'Salvar Projeto do Boletim Oficial',
          defaultPath: `boletim-edicao-${edition}.boletim.json`,
          filters: [{ name: 'Projeto Boletim Oficial', extensions: ['boletim.json', 'json'] }]
        }
        const dialogResult = win
          ? await dialog.showSaveDialog(win, options)
          : await dialog.showSaveDialog(options)

        if (dialogResult.canceled || !dialogResult.filePath) {
          return { canceled: true }
        }
        targetPath = dialogResult.filePath
      }

      if (!targetPath.toLowerCase().endsWith('.json')) {
        targetPath = `${targetPath}.boletim.json`
      }

      writeFileSync(targetPath, JSON.stringify(request.project, null, 2), 'utf-8')
      return { canceled: false, filePath: targetPath }
    }
  )

  ipcMain.handle(IPC_CHANNELS.PROJECT_LOAD, async (event): Promise<ProjectLoadResult> => {
    const win = getParentWindow(event.sender)
    const options: Electron.OpenDialogOptions = {
      title: 'Abrir Projeto do Boletim Oficial',
      filters: [{ name: 'Projeto Boletim Oficial', extensions: ['boletim.json', 'json'] }],
      properties: ['openFile']
    }
    const dialogResult = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)

    if (dialogResult.canceled || dialogResult.filePaths.length === 0) {
      return { canceled: true }
    }

    const filePath = dialogResult.filePaths[0]
    const raw = readFileSync(filePath, 'utf-8')
    const parsed = JSON.parse(raw) as BoletimProject

    const validatedDocuments = parsed.documents.map((doc) => ({
      ...doc,
      fileMissing: !existsSync(doc.filePath)
    }))

    return {
      canceled: false,
      filePath,
      project: {
        ...parsed,
        documents: validatedDocuments
      }
    }
  })

  ipcMain.handle(
    IPC_CHANNELS.PDF_GENERATE_PREVIEW,
    async (_event, request: GeneratePreviewRequest): Promise<Uint8Array> => {
      const startedAt = Date.now()
      const availableDocs = request.documents.filter(
        (doc) => !doc.fileMissing && existsSync(doc.filePath)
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
      const options: Electron.SaveDialogOptions = {
        title: 'Exportar Boletim Oficial (PDF)',
        defaultPath: `Boletim_Oficial_Edicao_${edition}.pdf`,
        filters: [{ name: 'Documento PDF', extensions: ['pdf'] }]
      }
      const dialogResult = win
        ? await dialog.showSaveDialog(win, options)
        : await dialog.showSaveDialog(options)

      if (dialogResult.canceled || !dialogResult.filePath) {
        return { canceled: true, usedGhostscript: false }
      }

      const availableDocs = request.documents.filter(
        (doc) => !doc.fileMissing && existsSync(doc.filePath)
      )
      const usedGhostscript = hasGhostscriptBinary()

      await exportBoletimPdf({
        metadata: request.metadata,
        documents: availableDocs,
        outputPath: dialogResult.filePath,
        profile: request.profile,
        skipGhostscript: !usedGhostscript,
        onProgress: (progress) => {
          event.sender.send(IPC_CHANNELS.PDF_EXPORT_PROGRESS, progress)
        }
      })

      return {
        canceled: false,
        filePath: dialogResult.filePath,
        usedGhostscript
      }
    }
  )

  ipcMain.handle(IPC_CHANNELS.APP_QUIT, () => {
    app.quit()
  })

  ipcMain.handle(
    IPC_CHANNELS.WINDOW_SET_TITLEBAR_THEME,
    (event, resolvedTheme: 'light' | 'dark') => {
      const win = getParentWindow(event.sender)
      if (!win || process.platform !== 'win32') return
      win.setTitleBarOverlay({
        color: resolvedTheme === 'dark' ? '#18181b' : '#f8fafc',
        symbolColor: resolvedTheme === 'dark' ? '#e4e4e7' : '#334155',
        height: 36
      })
    }
  )
}
