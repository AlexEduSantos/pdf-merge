import AdmZip from 'adm-zip'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { BoletimProject, BoManifest, DocumentItem, RecoveryInfo } from '@shared/types'
import { writeFileAtomic } from './atomicWrite'

export const BO_SCHEMA_VERSION = 1 as const
export const SESSION_DIR_PREFIX = 'boletim-session-'

/**
 * Cria uma pasta limpa de sessão em `os.tmpdir()/boletim-session-<id>/assets`.
 */
export function createSessionDir(baseTempDir: string = os.tmpdir()): string {
  const sessionDir = path.join(baseTempDir, `${SESSION_DIR_PREFIX}${randomUUID().slice(0, 12)}`)
  fs.mkdirSync(path.join(sessionDir, 'assets'), { recursive: true })
  return sessionDir
}

/**
 * Copia imediatamente um PDF original para `<sessionDir>/assets/<docId>.pdf`,
 * isolando o projeto de exclusões ou movimentações no Windows Explorer.
 */
export function copyPdfToSession(
  sourcePdfPath: string,
  sessionDir: string,
  docId: string = randomUUID()
): { id: string; sessionFilePath: string } {
  const assetsDir = path.join(sessionDir, 'assets')
  fs.mkdirSync(assetsDir, { recursive: true })
  const sessionFilePath = path.join(assetsDir, `${docId}.pdf`)
  fs.copyFileSync(sourcePdfPath, sessionFilePath)
  return { id: docId, sessionFilePath }
}

/**
 * Constrói o contrato `BoManifest` (schemaVersion 1) a partir de um `BoletimProject`.
 */
export function buildBoManifest(project: BoletimProject, appVersion: string): BoManifest {
  const nowIso = new Date().toISOString()
  return {
    schemaVersion: BO_SCHEMA_VERSION,
    appVersion,
    createdAt: project.createdAt ?? nowIso,
    updatedAt: nowIso,
    edition: {
      number: project.metadata.editionNumber,
      dateISO: project.metadata.publicationDate,
      dateFormatted: project.metadata.formattedDate,
      municipalityHeaderText: project.metadata.municipalityHeaderText,
      includeCover: project.metadata.includeCover ?? true,
      includeToc: project.metadata.includeToc ?? true,
      isComplementary: project.metadata.isComplementary ?? false
    },
    categoryOrder: project.categoryOrder,
    documents: project.documents.map((doc) => ({
      id: doc.id,
      originalFileName: doc.fileName,
      title: doc.title,
      ...(doc.description ? { description: doc.description } : {}),
      category: doc.category,
      pageCount: doc.pageCount
    }))
  }
}

/**
 * Empacota um `BoletimProject` no formato portátil `.bo` (ZIP contendo `manifest.json` + `assets/<uuid>.pdf`)
 * e grava em disco usando escrita atômica (`writeFileAtomic`).
 */
export function saveBoPackage(
  project: BoletimProject,
  targetPath: string,
  appVersion: string
): BoManifest {
  const manifest = buildBoManifest(project, appVersion)
  const zip = new AdmZip()

  zip.addFile('manifest.json', Buffer.from(JSON.stringify(manifest, null, 2), 'utf-8'))

  for (const doc of project.documents) {
    if (doc.filePath && fs.existsSync(doc.filePath)) {
      zip.addLocalFile(doc.filePath, 'assets', `${doc.id}.pdf`)
    }
  }

  writeFileAtomic(targetPath, zip.toBuffer())
  return manifest
}

/**
 * Lê apenas o `manifest.json` de um arquivo `.bo` sem extrair PDFs (útil para checagem de recuperação).
 */
export function readBoManifestOnly(boFilePath: string): BoManifest | null {
  if (!fs.existsSync(boFilePath)) return null
  try {
    const zip = new AdmZip(boFilePath)
    const entry = zip.getEntry('manifest.json')
    if (!entry) return null
    const parsed = JSON.parse(entry.getData().toString('utf-8')) as BoManifest
    if (parsed.schemaVersion !== BO_SCHEMA_VERSION) return null
    return parsed
  } catch {
    return null
  }
}

/**
 * Inspeciona um arquivo de auto-save (`autosave.bo`) para informar a UI se há sessão recuperável.
 */
export function inspectRecoveryFile(autosavePath: string): RecoveryInfo {
  const manifest = readBoManifestOnly(autosavePath)
  if (!manifest) {
    return { exists: false }
  }
  return {
    exists: true,
    editionNumber: manifest.edition.number,
    updatedAt: manifest.updatedAt,
    documentCount: manifest.documents.length
  }
}

/**
 * Extrai um pacote `.bo` para uma nova pasta limpa de sessão em `baseTempDir`,
 * valida o `manifest.json` (`schemaVersion`) e retorna o `BoletimProject` pronto para edição.
 */
export function loadBoPackage(
  boFilePath: string,
  baseTempDir: string = os.tmpdir()
): { project: BoletimProject; sessionDir: string; manifest: BoManifest } {
  if (!fs.existsSync(boFilePath)) {
    throw new Error(`Arquivo de projeto .bo não encontrado: ${boFilePath}`)
  }

  const zip = new AdmZip(boFilePath)
  const manifestEntry = zip.getEntry('manifest.json')
  if (!manifestEntry) {
    throw new Error('Pacote .bo inválido: manifest.json ausente.')
  }

  const manifest = JSON.parse(manifestEntry.getData().toString('utf-8')) as BoManifest
  if (manifest.schemaVersion !== BO_SCHEMA_VERSION) {
    throw new Error(
      `Versão de schema do pacote .bo não suportada: ${String(manifest.schemaVersion)} (esperado: ${BO_SCHEMA_VERSION}).`
    )
  }

  const sessionDir = createSessionDir(baseTempDir)
  const assetsDir = path.join(sessionDir, 'assets')

  // Extrai somente entradas dentro de assets/ de forma segura (prevenindo Zip Slip)
  for (const entry of zip.getEntries()) {
    if (entry.isDirectory) continue
    const normalized = entry.entryName.replace(/\\/g, '/')
    if (!normalized.startsWith('assets/') || !normalized.toLowerCase().endsWith('.pdf')) {
      continue
    }
    const safeBaseName = path.basename(normalized)
    if (!safeBaseName || safeBaseName.includes('..')) continue
    const destPath = path.join(assetsDir, safeBaseName)
    fs.writeFileSync(destPath, entry.getData())
  }

  const complementarySuffix = manifest.edition.isComplementary ? ' - Complementar' : ''
  const defaultHeaderText = `Telêmaco Borba, ${manifest.edition.dateFormatted} - Edição ${manifest.edition.number}${complementarySuffix}`

  const documents: DocumentItem[] = manifest.documents.map((doc) => {
    const extractedPath = path.join(assetsDir, `${doc.id}.pdf`)
    return {
      id: doc.id,
      filePath: extractedPath,
      fileName: doc.originalFileName,
      title: doc.title,
      description: doc.description ?? '',
      category: doc.category,
      pageCount: doc.pageCount,
      fileMissing: !fs.existsSync(extractedPath)
    }
  })

  const project: BoletimProject = {
    version: manifest.appVersion,
    createdAt: manifest.createdAt,
    updatedAt: manifest.updatedAt,
    metadata: {
      editionNumber: manifest.edition.number,
      publicationDate: manifest.edition.dateISO,
      formattedDate: manifest.edition.dateFormatted,
      municipalityHeaderText: manifest.edition.municipalityHeaderText ?? defaultHeaderText,
      includeCover: manifest.edition.includeCover,
      includeToc: manifest.edition.includeToc,
      isComplementary: manifest.edition.isComplementary
    },
    documents,
    categoryOrder: manifest.categoryOrder
  }

  return { project, sessionDir, manifest }
}

/**
 * Remove todas as pastas temporárias `boletim-session-*` no diretório temporário.
 */
export function cleanupSessionDirs(baseTempDir: string = os.tmpdir()): void {
  try {
    const entries = fs.readdirSync(baseTempDir, { withFileTypes: true })
    for (const entry of entries) {
      if (entry.isDirectory() && entry.name.startsWith(SESSION_DIR_PREFIX)) {
        fs.rmSync(path.join(baseTempDir, entry.name), { recursive: true, force: true })
      }
    }
  } catch {
    // Ignora falhas de limpeza no encerramento
  }
}
