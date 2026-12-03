import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  extractDirectoryPath,
  readUserPreferences,
  resolveExistingDir,
  saveUserPreferences
} from '../userPrefs'

describe('userPrefs - memorização de pastas', () => {
  let workDir: string
  let prefsPath: string

  beforeEach(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'boletim-prefs-test-'))
    prefsPath = path.join(workDir, 'preferences.json')
  })

  afterEach(() => {
    fs.rmSync(workDir, { recursive: true, force: true })
  })

  it('retorna objeto vazio quando o arquivo não existe ou contém JSON inválido', () => {
    expect(readUserPreferences(prefsPath)).toEqual({})

    fs.writeFileSync(prefsPath, '{json-corrompido', 'utf-8')
    expect(readUserPreferences(prefsPath)).toEqual({})
  })

  it('salva e mescla preferências atomicamente preservando campos anteriores', () => {
    const atosDir = path.join(workDir, 'atos-2026')
    const projetosDir = path.join(workDir, 'projetos')
    fs.mkdirSync(atosDir, { recursive: true })
    fs.mkdirSync(projetosDir, { recursive: true })

    saveUserPreferences(prefsPath, { lastImportDir: atosDir })
    expect(readUserPreferences(prefsPath)).toEqual({
      lastImportDir: atosDir,
      lastProjectDir: undefined,
      lastExportDir: undefined
    })

    saveUserPreferences(prefsPath, { lastProjectDir: projetosDir })
    expect(readUserPreferences(prefsPath)).toEqual({
      lastImportDir: atosDir,
      lastProjectDir: projetosDir,
      lastExportDir: undefined
    })

    const leftovers = fs.readdirSync(workDir).filter((f) => f.endsWith('.tmp'))
    expect(leftovers).toHaveLength(0)
  })

  it('extrai pasta pai de um arquivo PDF e rejeita diretórios removidos do disco', () => {
    const folder = path.join(workDir, 'secretaria-fazenda')
    fs.mkdirSync(folder, { recursive: true })
    const pdfPath = path.join(folder, 'decreto_123.pdf')
    fs.writeFileSync(pdfPath, '%PDF-1.4\n%%EOF')

    expect(extractDirectoryPath(pdfPath)).toBe(folder)
    expect(extractDirectoryPath(folder)).toBe(folder)
    expect(resolveExistingDir(folder)).toBe(folder)

    fs.rmSync(folder, { recursive: true, force: true })
    expect(resolveExistingDir(folder)).toBeUndefined()
  })
})
