import { contextBridge, ipcRenderer, webUtils } from 'electron'
import {
  BoletimIpcApi,
  ExportFinalRequest,
  ExportProgress,
  GeneratePreviewRequest,
  IPC_CHANNELS,
  LayoutConfig,
  ProjectSaveRequest
} from '@shared/types'

const boletimApi: BoletimIpcApi = {
  openPdfFiles: () => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_OPEN_PDF_FILES),
  replacePdfFile: () => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_REPLACE_PDF_FILE),
  inspectPdfFiles: (filePaths: string[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.PDF_INSPECT_FILES, filePaths),
  saveProject: (request: ProjectSaveRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_SAVE, request),
  loadProject: () => ipcRenderer.invoke(IPC_CHANNELS.PROJECT_LOAD),
  loadProjectByPath: (filePath: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.PROJECT_LOAD_BY_PATH, filePath),
  generatePreview: (request: GeneratePreviewRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.PDF_GENERATE_PREVIEW, request),
  exportFinal: (request: ExportFinalRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.PDF_EXPORT_FINAL, request),
  onExportProgress: (callback: (progress: ExportProgress) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: ExportProgress): void => {
      callback(progress)
    }
    ipcRenderer.on(IPC_CHANNELS.PDF_EXPORT_PROGRESS, listener)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.PDF_EXPORT_PROGRESS, listener)
    }
  },
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  quitApp: () => ipcRenderer.invoke(IPC_CHANNELS.APP_QUIT),
  setDirtyState: (isDirty: boolean) => ipcRenderer.invoke(IPC_CHANNELS.APP_SET_DIRTY_STATE, isDirty),
  setTitleBarTheme: (resolvedTheme: 'light' | 'dark') =>
    ipcRenderer.invoke(IPC_CHANNELS.WINDOW_SET_TITLEBAR_THEME, resolvedTheme),
  checkSystemHealth: () => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_CHECK_HEALTH),
  openLogsFolder: () => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_OPEN_LOGS_FOLDER),
  getLayoutConfig: () => ipcRenderer.invoke(IPC_CHANNELS.LAYOUT_GET_CONFIG),
  saveLayoutConfig: (config: LayoutConfig) =>
    ipcRenderer.invoke(IPC_CHANNELS.LAYOUT_SAVE_CONFIG, config),
  replaceTemplate: (kind: 'cover' | 'header') =>
    ipcRenderer.invoke(IPC_CHANNELS.LAYOUT_REPLACE_TEMPLATE, kind)
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('boletimApi', boletimApi)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.boletimApi = boletimApi
}
