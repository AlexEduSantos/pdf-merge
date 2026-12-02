import { app } from 'electron'
import log from 'electron-log/main'
import fs from 'node:fs'
import path from 'node:path'

export type LogLevel = 'INFO' | 'WARN' | 'ERROR'

const MAX_LOG_BYTES = 5 * 1024 * 1024 // 5 MB conforme 05-engineering-standards.md §4.2
const MAX_ARCHIVED_LOGS = 3

let initialized = false

function rotateLogArchive(oldLogFile: { path: string }): void {
  const filePath = oldLogFile.path
  try {
    // Rotaciona mantendo os últimos 3 arquivos: .3 (apagado), .2 -> .3, .1 -> .2, atual -> .1
    for (let i = MAX_ARCHIVED_LOGS; i >= 1; i--) {
      const current = i === 1 ? filePath : `${filePath}.${i - 1}`
      const next = `${filePath}.${i}`
      if (i === MAX_ARCHIVED_LOGS && fs.existsSync(next)) {
        fs.rmSync(next, { force: true })
      }
      if (fs.existsSync(current)) {
        fs.renameSync(current, next)
      }
    }
  } catch {
    // Fallback silencioso para não interromper logging
  }
}

export function getLogsDirectory(): string {
  const logsDir = app.getPath('logs')
  fs.mkdirSync(logsDir, { recursive: true })
  return logsDir
}

export function getLogFilePath(): string {
  return path.join(getLogsDirectory(), 'main.log')
}

export function getRendererLogFilePath(): string {
  return path.join(getLogsDirectory(), 'renderer.log')
}

export function initLogger(): void {
  if (initialized) return
  initialized = true

  log.initialize()
  log.transports.file.resolvePathFn = () => getLogFilePath()
  log.transports.file.maxSize = MAX_LOG_BYTES
  log.transports.file.archiveLogFn = rotateLogArchive
  log.transports.file.format = '[{y}-{m}-{d} {h}:{i}:{s}.{ms}] [{level}] {text}'
  log.transports.console.format = '[{h}:{i}:{s}.{ms}] [{level}] {text}'
}

function formatDetails(details?: unknown): string {
  if (details === undefined) return ''
  if (details instanceof Error) {
    return ` | ${details.stack ?? details.message}`
  }
  if (typeof details === 'string') {
    return ` | ${details}`
  }
  try {
    return ` | ${JSON.stringify(details)}`
  } catch {
    return ` | ${String(details)}`
  }
}

function appendRendererLog(level: LogLevel, message: string, details?: unknown): void {
  try {
    const target = getRendererLogFilePath()
    if (fs.existsSync(target) && fs.statSync(target).size >= MAX_LOG_BYTES) {
      rotateLogArchive({ path: target })
    }
    const line = `[${new Date().toISOString()}] [${level}] ${message}${formatDetails(details)}\n`
    fs.appendFileSync(target, line, 'utf-8')
  } catch {
    // Fallback silencioso
  }
}

export function writeLog(level: LogLevel, scope: string, message: string, details?: unknown): void {
  initLogger()
  const formatted = `[${scope}] ${message}${formatDetails(details)}`

  if (level === 'ERROR') {
    log.error(formatted)
  } else if (level === 'WARN') {
    log.warn(formatted)
  } else {
    log.info(formatted)
  }

  if (scope === 'renderer' || scope === 'renderer-console') {
    appendRendererLog(level, `[${scope}] ${message}`, details)
  }
}

export const logger = {
  info: (scope: string, message: string, details?: unknown): void =>
    writeLog('INFO', scope, message, details),
  warn: (scope: string, message: string, details?: unknown): void =>
    writeLog('WARN', scope, message, details),
  error: (scope: string, message: string, details?: unknown): void =>
    writeLog('ERROR', scope, message, details)
}
