import React from 'react'
import type { EditionMetadata } from '@shared/types'
import { buildMunicipalityHeaderText } from '../utils/boletimUtils'

interface EditionConfigCardProps {
  metadata: EditionMetadata
  onChangeMetadata: (updated: EditionMetadata) => void
  onDateChange: (isoDate: string) => void
  onEditionChange: (editionNumber: string) => void
}

interface ToggleSwitchProps {
  checked: boolean
  label: string
  onChange: (checked: boolean) => void
}

const ToggleSwitch: React.FC<ToggleSwitchProps> = ({ checked, label, onChange }) => (
  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none dark:text-zinc-300">
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
        checked ? 'bg-[#1e293b] dark:bg-blue-600' : 'bg-slate-300 dark:bg-zinc-700'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-4' : 'translate-x-0.5'
        }`}
      />
    </button>
    <span>{label}</span>
  </label>
)

export const EditionConfigCard: React.FC<EditionConfigCardProps> = ({
  metadata,
  onChangeMetadata,
  onDateChange,
  onEditionChange
}) => {
  const includeCover = metadata.includeCover ?? true
  const includeToc = metadata.includeToc ?? true
  const isComplementary = metadata.isComplementary ?? false

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
          Configuração da Edição
        </h2>
      </div>

      <div className="grid grid-cols-12 gap-2">
        <label className="col-span-4 2xl:col-span-3 flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">
            Edição nº
          </span>
          <input
            type="text"
            value={metadata.editionNumber}
            onChange={(e) => onEditionChange(e.target.value)}
            placeholder="2001"
            className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-semibold text-slate-900 tabular-nums transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
          />
        </label>

        <label className="col-span-8 2xl:col-span-4 flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">Data</span>
          <input
            type="date"
            value={metadata.publicationDate}
            onChange={(e) => onDateChange(e.target.value)}
            className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 tabular-nums transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
          />
        </label>

        <label className="col-span-12 2xl:col-span-5 flex flex-col gap-1">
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
                municipalityHeaderText: buildMunicipalityHeaderText(
                  e.target.value,
                  metadata.editionNumber,
                  isComplementary
                )
              })
            }
            className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
          />
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-2.5 dark:border-zinc-800">
        <ToggleSwitch
          checked={includeCover}
          label="Capa (Pág. 1)"
          onChange={(checked) =>
            onChangeMetadata({
              ...metadata,
              includeCover: checked
            })
          }
        />

        <ToggleSwitch
          checked={includeToc}
          label="Sumário"
          onChange={(checked) =>
            onChangeMetadata({
              ...metadata,
              includeToc: checked
            })
          }
        />

        <ToggleSwitch
          checked={isComplementary}
          label="Complementar"
          onChange={(checked) =>
            onChangeMetadata({
              ...metadata,
              isComplementary: checked,
              municipalityHeaderText: buildMunicipalityHeaderText(
                metadata.formattedDate,
                metadata.editionNumber,
                checked
              )
            })
          }
        />
      </div>
    </div>
  )
}
