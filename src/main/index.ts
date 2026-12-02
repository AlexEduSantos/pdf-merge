import { app, shell, BrowserWindow, dialog, ipcMain } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { getDirtyState, registerIpcHandlers, setDirtyState } from './ipc/handlers'
import { getLogFilePath, logger } from './utils/logger'

process.on('uncaughtException', (error) => {
  logger.error('main', 'Uncaught exception', error)
})

process.on('unhandledRejection', (reason) => {
  logger.error('main', 'Unhandled promise rejection', reason)
})

function createWindow(): void {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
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
    mainWindow.show()
  })

  mainWindow.on('close', (event) => {
    if (!getDirtyState()) return
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'warning',
      buttons: ['Sair sem salvar', 'Cancelar'],
      defaultId: 1,
      cancelId: 1,
      title: 'Alterações não salvas',
      message: 'Existem alterações não salvas no projeto atual.',
      detail: 'Deseja realmente sair e descartar as alterações pendentes?'
    })
    if (choice === 1) {
      event.preventDefault()
    } else {
      setDirtyState(false)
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

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  logger.info('main', 'Aplicação iniciada', {
    version: app.getVersion(),
    logPath: getLogFilePath()
  })

  app.on('child-process-gone', (_event, details) => {
    logger.error('main', 'Child process gone', details)
  })

  // Set app user model id for windows
  electronApp.setAppUserModelId('br.gov.pr.telemacoborba.boletim-oficial')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // IPC test
  ipcMain.on('ping', () => console.log('pong'))
  registerIpcHandlers()

  createWindow()

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
