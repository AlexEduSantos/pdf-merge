import React from 'react'
import { Download, FileText, FolderOpen, Save } from 'lucide-react'
import type { EditionMetadata, ExportProfile } from '@shared/types'

interface HeaderBarProps {
  metadata: EditionMetadata
  onChangeMetadata: (updated: EditionMetadata) => void
  onDateChange: (isoDate: string) => void
  onEditionChange: (editionNumber: string) => void
  exportProfile: ExportProfile
  onChangeExportProfile: (profile: ExportProfile) => void
  onOpenProject: () => void
  onSaveProject: () => void
  onExportPdf: () => void
  isExporting: boolean
  hasDocuments: boolean
  projectFilePath?: string
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  metadata,
  onChangeMetadata,
  onDateChange,
  onEditionChange,
  exportProfile,
  onChangeExportProfile,
  onOpenProject,
  onSaveProject,
  onExportPdf,
  isExporting,
  hasDocuments,
  projectFilePath
}) => {
  return (
    <header className="border-b border-slate-200 bg-white px-4 py-3 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Identidade */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold leading-tight text-slate-900">
              Gerador de Boletim Oficial
            </h1>
            <p className="text-xs text-slate-500">
              Prefeitura Municipal de Telêmaco Borba
              {projectFilePath ? ` • ${projectFilePath.split(/[\\/]/).pop()}` : ''}
            </p>
          </div>
        </div>

        {/* Metadados da Edição */}
        <div className="flex flex-wrap items-end gap-2.5">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-slate-600">Edição nº</span>
            <input
              type="text"
              value={metadata.editionNumber}
              onChange={(e) => onEditionChange(e.target.value)}
              placeholder="Ex: 2001"
              className="h-8 w-24 rounded-md border border-slate-300 px-2.5 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-slate-600">Data</span>
            <input
              type="date"
              value={metadata.publicationDate}
              onChange={(e) => onDateChange(e.target.value)}
              className="h-8 rounded-md border border-slate-300 px-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-slate-600">
              Data por extenso (editável)
            </span>
            <input
              type="text"
              value={metadata.formattedDate}
              onChange={(e) =>
                onChangeMetadata({
                  ...metadata,
                  formattedDate: e.target.value,
                  municipalityHeaderText: `Telêmaco Borba, ${e.target.value} - Edição ${metadata.editionNumber}`
                })
              }
              className="h-8 w-52 rounded-md border border-slate-300 px-2.5 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-slate-600">Incluir no PDF</span>
            <div className="flex h-8 items-center gap-1.5">
              <label
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium select-none transition ${
                  (metadata.includeCover ?? true)
                    ? 'border-blue-300 bg-blue-50 text-blue-900'
                    : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={metadata.includeCover ?? true}
                  onChange={(e) =>
                    onChangeMetadata({
                      ...metadata,
                      includeCover: e.target.checked
                    })
                  }
                  className="h-3.5 w-3.5 rounded border-slate-300 accent-blue-700"
                />
                Capa
              </label>

              <label
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium select-none transition ${
                  (metadata.includeToc ?? true)
                    ? 'border-blue-300 bg-blue-50 text-blue-900'
                    : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={metadata.includeToc ?? true}
                  onChange={(e) =>
                    onChangeMetadata({
                      ...metadata,
                      includeToc: e.target.checked
                    })
                  }
                  className="h-3.5 w-3.5 rounded border-slate-300 accent-blue-700"
                />
                Sumário
              </label>
            </div>
          </div>
        </div>

        {/* Ações de Projeto e Exportação */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenProject}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Abrir Projeto
          </button>

          <button
            type="button"
            onClick={onSaveProject}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Save className="h-3.5 w-3.5" />
            Salvar Projeto
          </button>

          <div className="ml-1 flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 p-1">
            <select
              value={exportProfile}
              onChange={(e) => onChangeExportProfile(e.target.value as ExportProfile)}
              aria-label="Perfil de exportação"
              className="h-6 rounded bg-transparent px-1.5 text-xs font-medium text-slate-700 focus:outline-none"
            >
              <option value="web">Web / Portal (~150 DPI)</option>
              <option value="print">Impressão (300 DPI)</option>
            </select>

            <button
              type="button"
              onClick={onExportPdf}
              disabled={!hasDocuments || isExporting}
              className="inline-flex h-7 items-center gap-1.5 rounded bg-blue-700 px-3 text-xs font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {isExporting ? 'Exportando...' : 'Exportar PDF'}
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}
