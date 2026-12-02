import { app, shell, BrowserWindow, dialog, ipcMain } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { IPC_CHANNELS } from '@shared/types'
import icon from '../../resources/icon.png?asset'
import {
  cleanupOnCleanQuit,
  getDirtyState,
  registerIpcHandlers,
  setDirtyState,
  setPendingOsFile
} from './ipc/handlers'
import { getLogFilePath, initLogger, logger } from './utils/logger'

initLogger()

process.on('uncaughtException', (error) => {
  logger.error('main', 'Uncaught exception', error)
})

process.on('unhandledRejection', (reason) => {
  logger.error('main', 'Unhandled promise rejection', reason)
})

function extractBoFileFromArgv(argv: string[]): string | null {
  for (const arg of argv) {
    if (!arg || arg.startsWith('-')) continue
    if (arg.toLowerCase().endsWith('.bo')) {
      return arg
    }
  }
  return null
}

let mainWindow: BrowserWindow | null = null

const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  const initialBoFile = extractBoFileFromArgv(process.argv.slice(1))
  if (initialBoFile) {
    setPendingOsFile(initialBoFile)
  }

  app.on('second-instance', (_event, commandLine) => {
    const boFilePath = extractBoFileFromArgv(commandLine.slice(1))
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
      if (boFilePath) {
        logger.info('main', 'Abertura de arquivo .bo via second-instance', { boFilePath })
        mainWindow.webContents.send(IPC_CHANNELS.PROJECT_OPEN_FROM_OS, boFilePath)
      }
    } else if (boFilePath) {
      setPendingOsFile(boFilePath)
    }
  })

  const createWindow = (): void => {
    mainWindow = new BrowserWindow({
      width: 1280,
      height: 800,
      minWidth: 1024,
      minHeight: 680,
      title: 'Gerador de Boletim Oficial — Telêmaco Borba',
      show: false,
      autoHideMenuBar: true,
      titleBarStyle: 'hidden',
      ...(process.platform === 'win32'
        ? {
            titleBarOverlay: {
              color: '#18202c',
              symbolColor: '#e2e8f0',
              height: 34
            }
          }
        : {}),
      icon,
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    })

    mainWindow.on('ready-to-show', () => {
      mainWindow?.show()
    })

    mainWindow.on('closed', () => {
      mainWindow = null
    })

    mainWindow.on('close', (event) => {
      if (!getDirtyState() || !mainWindow) return
      const choice = dialog.showMessageBoxSync(mainWindow, {
        type: 'warning',
        buttons: ['Salvar', 'Descartar alterações', 'Cancelar'],
        defaultId: 0,
        cancelId: 2,
        title: 'Alterações não salvas',
        message: 'Existem alterações não salvas no projeto atual.',
        detail: 'Deseja salvar antes de fechar o aplicativo?'
      })
      if (choice === 0) {
        event.preventDefault()
        mainWindow.webContents.send(IPC_CHANNELS.APP_REQUEST_SAVE_AND_QUIT)
      } else if (choice === 1) {
        setDirtyState(false)
      } else {
        event.preventDefault()
      }
    })

    mainWindow.webContents.on('render-process-gone', (_event, details) => {
      logger.error('renderer', 'Render process gone (possível tela branca)', details)
    })

    mainWindow.webContents.on('unresponsive', () => {
      logger.warn('renderer', 'Janela ficou sem resposta (unresponsive)')
    })

    mainWindow.webContents.on('responsive', () => {
      logger.info('renderer', 'Janela voltou a responder')
    })

    mainWindow.webContents.on('console-message', (event) => {
      if (event.level === 'error') {
        logger.error('renderer-console', event.message, {
          sourceId: event.sourceId,
          line: event.lineNumber
        })
      } else if (event.level === 'warning') {
        logger.warn('renderer-console', event.message, {
          sourceId: event.sourceId,
          line: event.lineNumber
        })
      }
    })

    mainWindow.webContents.setWindowOpenHandler((details) => {
      shell.openExternal(details.url)
      return { action: 'deny' }
    })

    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
      mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
    } else {
      mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
    }
  }

  app.whenReady().then(() => {
    logger.info('main', 'Aplicação iniciada', {
      version: app.getVersion(),
      logPath: getLogFilePath()
    })

    app.on('child-process-gone', (_event, details) => {
      logger.error('main', 'Child process gone', details)
    })

    electronApp.setAppUserModelId('br.gov.pr.telemacoborba.boletim-oficial')

    app.on('browser-window-created', (_, window) => {
      optimizer.watchWindowShortcuts(window)
    })

    ipcMain.on('ping', () => console.log('pong'))
    registerIpcHandlers()

    createWindow()

    app.on('activate', function () {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('will-quit', () => {
    logger.info('main', 'Encerramento limpo: limpando autosave e sessões temporárias')
    cleanupOnCleanQuit()
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })
}
