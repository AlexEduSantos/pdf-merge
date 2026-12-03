import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { writeFileAtomic } from './atomicWrite'

/**
 * Preferências leves do operador persistidas em `userData/preferences.json`.
 */
export interface UserPreferences {
  /** Última pasta utilizada ao importar ou substituir PDFs */
  lastImportDir?: string
  /** Última pasta utilizada ao abrir ou salvar projetos .bo */
  lastProjectDir?: string
  /** Última pasta utilizada ao exportar o PDF final do Boletim */
  lastExportDir?: string
}

/**
 * Verifica se um caminho existe no disco e representa um diretório válido.
 */
export function resolveExistingDir(dirPath?: string): string | undefined {
  if (!dirPath || typeof dirPath !== 'string') return undefined
  try {
    if (existsSync(dirPath) && statSync(dirPath).isDirectory()) {
      return dirPath
    }
  } catch {
    return undefined
  }
  return undefined
}

/**
 * Lê o arquivo JSON de preferências de forma tolerante a ausência ou corrupção.
 */
export function readUserPreferences(prefsFilePath: string): UserPreferences {
  try {
    if (!existsSync(prefsFilePath)) return {}
    const raw = readFileSync(prefsFilePath, 'utf-8')
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }
    const record = parsed as Record<string, unknown>
    return {
      lastImportDir: typeof record.lastImportDir === 'string' ? record.lastImportDir : undefined,
      lastProjectDir: typeof record.lastProjectDir === 'string' ? record.lastProjectDir : undefined,
      lastExportDir: typeof record.lastExportDir === 'string' ? record.lastExportDir : undefined
    }
  } catch {
    return {}
  }
}

/**
 * Atualiza parcialmente as preferências do usuário com escrita atômica.
 */
export function saveUserPreferences(
  prefsFilePath: string,
  patch: Partial<UserPreferences>
): UserPreferences {
  const current = readUserPreferences(prefsFilePath)
  const merged: UserPreferences = {
    ...current,
    ...patch
  }
  mkdirSync(dirname(prefsFilePath), { recursive: true })
  writeFileAtomic(prefsFilePath, Buffer.from(JSON.stringify(merged, null, 2), 'utf-8'))
  return merged
}

/**
 * Extrai o diretório pai quando recebe um caminho de arquivo ou preserva o diretório.
 */
export function extractDirectoryPath(fileOrDirPath: string): string | undefined {
  if (!fileOrDirPath || typeof fileOrDirPath !== 'string') return undefined
  try {
    if (existsSync(fileOrDirPath) && statSync(fileOrDirPath).isDirectory()) {
      return fileOrDirPath
    }
  } catch {
    // continua usando dirname
  }
  const parent = dirname(fileOrDirPath)
  return resolveExistingDir(parent)
}

function getAppPrefsPath(): string {
  return join(app.getPath('userData'), 'preferences.json')
}

export function getLastImportDir(): string | undefined {
  return resolveExistingDir(readUserPreferences(getAppPrefsPath()).lastImportDir)
}

export function rememberLastImportDir(fileOrDirPath: string): void {
  const dir = extractDirectoryPath(fileOrDirPath)
  if (!dir) return
  try {
    saveUserPreferences(getAppPrefsPath(), { lastImportDir: dir })
  } catch {
    // preferência não bloqueante
  }
}

export function getLastProjectDir(): string | undefined {
  return resolveExistingDir(readUserPreferences(getAppPrefsPath()).lastProjectDir)
}

export function rememberLastProjectDir(fileOrDirPath: string): void {
  const dir = extractDirectoryPath(fileOrDirPath)
  if (!dir) return
  try {
    saveUserPreferences(getAppPrefsPath(), { lastProjectDir: dir })
  } catch {
    // preferência não bloqueante
  }
}

export function getLastExportDir(): string | undefined {
  return resolveExistingDir(readUserPreferences(getAppPrefsPath()).lastExportDir)
}

export function rememberLastExportDir(fileOrDirPath: string): void {
  const dir = extractDirectoryPath(fileOrDirPath)
  if (!dir) return
  try {
    saveUserPreferences(getAppPrefsPath(), { lastExportDir: dir })
  } catch {
    // preferência não bloqueante
  }
}
