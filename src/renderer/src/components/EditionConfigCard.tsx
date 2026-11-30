import React from 'react'
import type { EditionMetadata } from '@shared/types'

interface EditionConfigCardProps {
  metadata: EditionMetadata
  onChangeMetadata: (updated: EditionMetadata) => void
  onDateChange: (isoDate: string) => void
  onEditionChange: (editionNumber: string) => void
}

export const EditionConfigCard: React.FC<EditionConfigCardProps> = ({
  metadata,
  onChangeMetadata,
  onDateChange,
  onEditionChange
}) => {
  const includeCover = metadata.includeCover ?? true
  const includeToc = metadata.includeToc ?? true

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
          Configuração da Edição
        </h2>
        <span className="text-[10px] font-medium tracking-wider text-slate-400 uppercase dark:text-zinc-500">
          Telêmaco Borba • PR
        </span>
      </div>

      <div className="grid grid-cols-12 gap-2.5">
        <label className="col-span-3 flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">
            Edição nº
          </span>
          <input
            type="text"
            value={metadata.editionNumber}
            onChange={(e) => onEditionChange(e.target.value)}
            placeholder="2001"
            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500"
          />
        </label>

        <label className="col-span-4 flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">Data</span>
          <input
            type="date"
            value={metadata.publicationDate}
            onChange={(e) => onDateChange(e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-800 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500"
          />
        </label>

        <label className="col-span-5 flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">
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
            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-800 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500"
          />
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-5 border-t border-slate-100 pt-3 dark:border-zinc-800">
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none dark:text-zinc-300">
          <input
            type="checkbox"
            checked={includeCover}
            onChange={(e) =>
              onChangeMetadata({
                ...metadata,
                includeCover: e.target.checked
              })
            }
            className="h-4 w-4 rounded border-slate-300 accent-blue-800 dark:border-zinc-600 dark:accent-blue-500"
          />
          Incluir Capa (Pág. 1)
        </label>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none dark:text-zinc-300">
          <input
            type="checkbox"
            checked={includeToc}
            onChange={(e) =>
              onChangeMetadata({
                ...metadata,
                includeToc: e.target.checked
              })
            }
            className="h-4 w-4 rounded border-slate-300 accent-blue-800 dark:border-zinc-600 dark:accent-blue-500"
          />
          Gerar Sumário Automático
        </label>
      </div>
    </div>
  )
}
