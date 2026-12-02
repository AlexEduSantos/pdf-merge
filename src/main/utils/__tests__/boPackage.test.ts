import AdmZip from 'adm-zip'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BoletimProject } from '@shared/types'
import { writeFileAtomic } from '../atomicWrite'
import {
  copyPdfToSession,
  createSessionDir,
  inspectRecoveryFile,
  loadBoPackage,
  saveBoPackage
} from '../boPackage'
import { assertAllowedExtension, hasAllowedExtension } from '../pathGuard'

describe('atomicWrite, pathGuard e boPackage (.bo)', () => {
  let workDir: string

  beforeEach(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'boletim-pkg-test-'))
  })

  afterEach(() => {
    fs.rmSync(workDir, { recursive: true, force: true })
  })

  it('writeFileAtomic grava dados íntegros sem deixar arquivos .tmp residuais', () => {
    const target = path.join(workDir, 'edicao_2001.bo')
    writeFileAtomic(target, Buffer.from('conteudo-v1', 'utf-8'))
    expect(fs.readFileSync(target, 'utf-8')).toBe('conteudo-v1')

    writeFileAtomic(target, Buffer.from('conteudo-v2-atualizado', 'utf-8'))
    expect(fs.readFileSync(target, 'utf-8')).toBe('conteudo-v2-atualizado')

    const leftovers = fs.readdirSync(workDir).filter((f) => f.endsWith('.tmp'))
    expect(leftovers).toHaveLength(0)
  })

  it('saveBoPackage e loadBoPackage fazem round-trip completo de manifest.json + assets/<uuid>.pdf', () => {
    const srcPdf = path.join(workDir, 'decreto-original.pdf')
    const pdfPayload = Buffer.from('%PDF-1.4\n%conteudo-simulado\n%%EOF')
    fs.writeFileSync(srcPdf, pdfPayload)

    const sessionDir = createSessionDir(workDir)
    const { id, sessionFilePath } = copyPdfToSession(srcPdf, sessionDir, 'uuid-doc-1')

    // Apaga o arquivo original para comprovar isolamento da sessão
    fs.rmSync(srcPdf)
    expect(fs.existsSync(sessionFilePath)).toBe(true)

    const project: BoletimProject = {
      version: '1.0.0',
      metadata: {
        editionNumber: '2001',
        publicationDate: '2026-12-02',
        formattedDate: '2 de dezembro de 2026',
        municipalityHeaderText: 'Telêmaco Borba, 2 de dezembro de 2026 - Edição 2001 - Complementar',
        includeCover: true,
        includeToc: true,
        isComplementary: true
      },
      categoryOrder: ['Poder Executivo', 'Licitações e Contratos'],
      documents: [
        {
          id,
          filePath: sessionFilePath,
          fileName: 'decreto-original.pdf',
          title: 'Decreto Municipal nº 10/2026',
          description: 'Dispõe sobre expediente.',
          category: 'Poder Executivo',
          pageCount: 2
        }
      ]
    }

    const boPath = path.join(workDir, 'edicao_2001.bo')
    const savedManifest = saveBoPackage(project, boPath, '1.0.0')

    expect(savedManifest.schemaVersion).toBe(1)
    expect(savedManifest.edition.isComplementary).toBe(true)

    const recovery = inspectRecoveryFile(boPath)
    expect(recovery.exists).toBe(true)
    expect(recovery.editionNumber).toBe('2001')
    expect(recovery.documentCount).toBe(1)

    const loaded = loadBoPackage(boPath, workDir)
    expect(loaded.manifest.schemaVersion).toBe(1)
    expect(loaded.project.metadata.editionNumber).toBe('2001')
    expect(loaded.project.metadata.isComplementary).toBe(true)
    expect(loaded.project.categoryOrder).toEqual(['Poder Executivo', 'Licitações e Contratos'])
    expect(loaded.project.documents).toHaveLength(1)
    expect(loaded.project.documents[0].fileMissing).toBe(false)
    expect(fs.readFileSync(loaded.project.documents[0].filePath)).toEqual(pdfPayload)
  })

  it('loadBoPackage rejeita schemaVersion incompatível', () => {
    const invalidBo = path.join(workDir, 'invalido.bo')
    const zip = new AdmZip()
    zip.addFile('manifest.json', Buffer.from(JSON.stringify({ schemaVersion: 99 }), 'utf-8'))
    writeFileAtomic(invalidBo, zip.toBuffer())

    expect(() => loadBoPackage(invalidBo, workDir)).toThrow(/schema/i)
  })

  it('pathGuard valida extensões permitidas (.pdf, .bo, .json) e bloqueia caminhos inválidos', () => {
    expect(hasAllowedExtension('C:\\docs\\edicao_2001.bo', ['.bo'])).toBe(true)
    expect(hasAllowedExtension('C:\\docs\\ATO.PDF', ['.pdf'])).toBe(true)
    expect(hasAllowedExtension('C:\\Windows\\System32\\cmd.exe', ['.pdf', '.bo', '.json'])).toBe(
      false
    )
    expect(hasAllowedExtension('file.pdf\0.exe', ['.pdf'])).toBe(false)
    expect(() => assertAllowedExtension('script.bat', ['.bo', '.json'])).toThrow(
      /não permitida/i
    )
  })
})
