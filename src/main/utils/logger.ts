import { app } from 'electron'
import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from 'fs'
import { join } from 'path'

export type LogLevel = 'INFO' | 'WARN' | 'ERROR'

const MAX_LOG_BYTES = 2 * 1024 * 1024 // 2 MB

let cachedLogPath: string | null = null

export function getLogFilePath(): string {
  if (cachedLogPath) return cachedLogPath
  const logsDir = join(app.getPath('userData'), 'logs')
  mkdirSync(logsDir, { recursive: true })
  cachedLogPath = join(logsDir, 'app.log')
  return cachedLogPath
}

function rotateIfNeeded(logPath: string): void {
  try {
    if (existsSync(logPath) && statSync(logPath).size > MAX_LOG_BYTES) {
      const backupPath = `${logPath}.old`
      renameSync(logPath, backupPath)
    }
  } catch {
    // Ignora falhas de rotação para não interromper o logging
  }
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

export function writeLog(level: LogLevel, scope: string, message: string, details?: unknown): void {
  const timestamp = new Date().toISOString()
  const line = `[${timestamp}] [${level}] [${scope}] ${message}${formatDetails(details)}\n`

  if (level === 'ERROR') {
    console.error(line.trimEnd())
  } else if (level === 'WARN') {
    console.warn(line.trimEnd())
  } else {
    console.log(line.trimEnd())
  }

  try {
    const logPath = getLogFilePath()
    rotateIfNeeded(logPath)
    appendFileSync(logPath, line, 'utf-8')
  } catch {
    // Fallback silencioso caso userData ainda não esteja pronto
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
