import React, { useEffect, useState } from 'react'
import {
  ArrowRight,
  ChevronRight,
  Copy,
  FilePlus2,
  Files,
  FileText,
  FolderOpen,
  History,
  LayoutGrid,
  LayoutTemplate,
  Upload,
  X
} from 'lucide-react'
import type { RecentProjectInfo, RecoveryInfo, SystemHealthReport } from '@shared/types'
import brasaoWelcome from '../assets/brasao-welcome.png'

interface WelcomeScreenProps {
  appVersion: string
  suggestedEditionNumber: string
  recoveryInfo: RecoveryInfo | null
  recentProjects: RecentProjectInfo[]
  healthReport: SystemHealthReport | null
  onNewOrdinaryEdition: () => void
  onNewComplementaryEdition: () => void
  onOpenProjectDialog: () => void
  onOpenRecentProject: (filePath: string) => void
  onUseRecentAsBase: (filePath: string) => void
  onDropProjectFile: (filePath: string) => void
  onRestoreRecovery: () => void
  onDiscardRecovery: () => void
  onOpenCategoriesModal: () => void
  onOpenLayoutModal: () => void
  onOpenHealthModal: () => void
}

function formatIsoToShortBrDate(isoDate?: string, fallbackFormatted?: string): string {
  if (isoDate) {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim())
    if (match) {
      return `${match[3]}/${match[2]}/${match[1]}`
    }
  }
  return fallbackFormatted || 'Data não informada'
}

function formatRecoveryTimestamp(isoTimestamp?: string): string {
  if (!isoTimestamp) return 'recentemente'
  const date = new Date(isoTimestamp)
  if (Number.isNaN(date.getTime())) return 'recentemente'

  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const timeText = `${hours}:${minutes}`

  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const diffDays = Math.round((startOfToday - startOfDate) / (24 * 60 * 60 * 1000))

  if (diffDays === 0) return `hoje, às ${timeText}`
  if (diffDays === 1) return `ontem, às ${timeText}`

  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `em ${day}/${month}/${date.getFullYear()}, às ${timeText}`
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  appVersion,
  suggestedEditionNumber,
  recoveryInfo,
  recentProjects,
  healthReport,
  onNewOrdinaryEdition,
  onNewComplementaryEdition,
  onOpenProjectDialog,
  onOpenRecentProject,
  onUseRecentAsBase,
  onDropProjectFile,
  onRestoreRecovery,
  onDiscardRecovery,
  onOpenCategoriesModal,
  onOpenLayoutModal,
  onOpenHealthModal
}) => {
  const [selectedRecentPath, setSelectedRecentPath] = useState<string | null>(
    () => recentProjects[0]?.filePath ?? null
  )
  const [isDragOverBo, setIsDragOverBo] = useState(false)

  useEffect(() => {
    if (recentProjects.length === 0) {
      setSelectedRecentPath(null)
      return
    }
    setSelectedRecentPath((prev) => {
      if (prev && recentProjects.some((item) => item.filePath === prev)) {
        return prev
      }
      return recentProjects[0].filePath
    })
  }, [recentProjects])

  const handleDragOver = (e: React.DragEvent<HTMLElement>): void => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOverBo(true)
  }

  const handleDragLeave = (e: React.DragEvent<HTMLElement>): void => {
    e.preventDefault()
    e.stopPropagation()
    if (e.currentTarget === e.target) {
      setIsDragOverBo(false)
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLElement>): void => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOverBo(false)

    const droppedFiles = Array.from(e.dataTransfer.files)
    const projectFile = droppedFiles
      .map((file) => window.boletimApi.getPathForFile(file))
      .find((fp) => fp && (fp.toLowerCase().endsWith('.bo') || fp.toLowerCase().endsWith('.json')))

    if (projectFile) {
      onDropProjectFile(projectFile)
    }
  }

  const ghostscriptOk = healthReport ? healthReport.ghostscriptAvailable : true
  const templatesOk = healthReport
    ? healthReport.coverTemplateAvailable && healthReport.headerTemplateAvailable
    : true

  return (
    <main
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="flex min-h-0 flex-1 flex-col bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100"
    >
      {/* Área central rolável */}
      <div className="flex-1 overflow-y-auto px-6 py-8 sm:px-10 sm:py-10">
        <div className="mx-auto w-full max-w-4xl">
          {/* Cabeçalho institucional centralizado */}
          <div className="flex flex-col items-center text-center">
            <img
              src={brasaoWelcome}
              alt="Brasão de Telêmaco Borba"
              width={48}
              height={48}
              className="h-12 w-12 object-contain"
            />
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
              Gerador de Boletim Oficial
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2">
              <p className="text-sm text-slate-600 dark:text-zinc-400">
                Prefeitura Municipal de Telêmaco Borba
              </p>
              <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                v{appVersion}
              </span>
            </div>
          </div>

          {/* Alerta condicional de edição não salva (auto-save) */}
          {recoveryInfo?.exists && (
            <section
              role="alert"
              aria-label="Edição não salva detectada"
              className="mt-7 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50/90 px-4 py-3.5 dark:border-amber-700/60 dark:bg-amber-950/35"
            >
              <div className="flex min-w-0 items-start gap-3">
                <History
                  aria-hidden="true"
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-amber-950 dark:text-amber-200">
                    Você tem uma edição não salva
                  </p>
                  <p className="mt-0.5 text-xs text-amber-900 tabular-nums dark:text-amber-300/90">
                    Edição {recoveryInfo.editionNumber || '—'} · Rascunho salvo automaticamente{' '}
                    {formatRecoveryTimestamp(recoveryInfo.updatedAt)}.
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={onRestoreRecovery}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-amber-950 transition hover:bg-amber-200/60 focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:outline-none dark:text-amber-200 dark:hover:bg-amber-900/50"
                >
                  Restaurar rascunho
                  <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onDiscardRecovery}
                  aria-label="Descartar rascunho salvo automaticamente"
                  title="Descartar rascunho"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-amber-800 transition hover:bg-amber-200/60 focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:outline-none dark:text-amber-300 dark:hover:bg-amber-900/50"
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              </div>
            </section>
          )}

          {/* Grid principal de 2 colunas */}
          <div className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-12">
            {/* Coluna Esquerda — Comece por aqui */}
            <section aria-labelledby="welcome-start-heading" className="md:col-span-5">
              <h2
                id="welcome-start-heading"
                className="text-base font-bold tracking-tight text-slate-900 dark:text-zinc-100"
              >
                Comece por aqui
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">
                Crie uma edição ou continue um projeto existente.
              </p>

              <div className="mt-4 space-y-2.5">
                {/* Ação Primária: Nova Edição Ordinária */}
                <button
                  type="button"
                  onClick={onNewOrdinaryEdition}
                  className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-2xs transition hover:border-blue-300 hover:bg-blue-50/30 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-blue-500/60 dark:hover:bg-zinc-900"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-900 text-white dark:bg-blue-600">
                      <FilePlus2 aria-hidden="true" className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-sm font-bold text-blue-900 dark:text-blue-400">
                        Nova Edição Ordinária
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-600 tabular-nums dark:text-zinc-400">
                        Sugestão: Edição {suggestedEditionNumber}
                      </span>
                    </div>
                  </div>
                  <ChevronRight
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-blue-900/70 transition motion-safe:group-hover:translate-x-0.5 dark:text-blue-400"
                  />
                </button>

                {/* Ação 2: Nova Edição Complementar */}
                <button
                  type="button"
                  onClick={onNewComplementaryEdition}
                  className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-2xs transition hover:border-slate-300 hover:bg-slate-50/60 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/70"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                      <Files aria-hidden="true" className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-sm font-bold text-slate-900 dark:text-zinc-100">
                        Nova Edição Complementar
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-600 dark:text-zinc-400">
                        Vincule à edição ordinária de origem.
                      </span>
                    </div>
                  </div>
                  <ChevronRight
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-slate-500 transition motion-safe:group-hover:translate-x-0.5 dark:text-zinc-400"
                  />
                </button>

                {/* Ação 3: Abrir Projeto .bo... */}
                <button
                  type="button"
                  onClick={onOpenProjectDialog}
                  className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-2xs transition hover:border-slate-300 hover:bg-slate-50/60 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/70"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                      <FolderOpen aria-hidden="true" className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-sm font-bold text-slate-900 dark:text-zinc-100">
                        Abrir Projeto .bo...
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-600 dark:text-zinc-400">
                        Selecione um projeto salvo neste computador.
                      </span>
                    </div>
                  </div>
                  <ChevronRight
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-slate-500 transition motion-safe:group-hover:translate-x-0.5 dark:text-zinc-400"
                  />
                </button>
              </div>

              {/* Atalhos de configuração */}
              <div className="mt-4 space-y-1">
                <button
                  type="button"
                  onClick={onOpenCategoriesModal}
                  className="group flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-200/60 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                >
                  <span className="flex items-center gap-2.5">
                    <LayoutGrid aria-hidden="true" className="h-4 w-4 text-slate-500 dark:text-zinc-400" />
                    Gerenciar Categorias/Órgãos
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-slate-500 transition motion-safe:group-hover:translate-x-0.5 dark:text-zinc-400"
                  />
                </button>

                <button
                  type="button"
                  onClick={onOpenLayoutModal}
                  className="group flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-200/60 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                >
                  <span className="flex items-center gap-2.5">
                    <LayoutTemplate
                      aria-hidden="true"
                      className="h-4 w-4 text-slate-500 dark:text-zinc-400"
                    />
                    Configurar Templates e Margens
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-slate-500 transition motion-safe:group-hover:translate-x-0.5 dark:text-zinc-400"
                  />
                </button>
              </div>
            </section>

            {/* Coluna Direita — Edições Recentes + Dropzone .bo */}
            <section aria-labelledby="welcome-recent-heading" className="md:col-span-7">
              <div className="flex items-baseline justify-between gap-2">
                <h2
                  id="welcome-recent-heading"
                  className="text-base font-bold tracking-tight text-slate-900 dark:text-zinc-100"
                >
                  Edições Recentes
                </h2>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Neste computador</span>
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">
                Retome uma edição ou reutilize sua estrutura.
              </p>

              {/* Card agrupado de projetos recentes */}
              <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
                {recentProjects.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                    <FileText
                      aria-hidden="true"
                      className="h-8 w-8 text-slate-500 dark:text-zinc-400"
                    />
                    <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-zinc-200">
                      Nenhuma edição recente neste computador
                    </p>
                    <p className="mt-1 max-w-sm text-xs text-slate-600 dark:text-zinc-400">
                      Projetos salvos no formato .bo aparecerão aqui para retomada rápida ou
                      reutilização da estrutura de órgãos.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-zinc-800">
                    {recentProjects.map((item) => {
                      const isSelected = selectedRecentPath === item.filePath
                      return (
                        <article
                          key={item.filePath}
                          onClick={() => setSelectedRecentPath(item.filePath)}
                          onDoubleClick={() => {
                            if (item.exists) onOpenRecentProject(item.filePath)
                          }}
                          className={`px-4 py-3.5 transition ${
                            isSelected
                              ? 'bg-slate-50/70 dark:bg-zinc-800/35'
                              : 'hover:bg-slate-50/50 dark:hover:bg-zinc-800/25'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setSelectedRecentPath(item.filePath)
                              }}
                              className="min-w-0 flex-1 text-left focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <FileText
                                  aria-hidden="true"
                                  className="h-4 w-4 shrink-0 text-slate-500 dark:text-zinc-400"
                                />
                                <span className="text-sm font-bold text-slate-900 tabular-nums dark:text-zinc-100">
                                  Edição {item.editionNumber}
                                </span>
                                <span className="text-xs text-slate-500 dark:text-zinc-400">
                                  {item.isComplementary ? 'Complementar' : 'Ordinária'}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-slate-600 tabular-nums dark:text-zinc-400">
                                Publicação:{' '}
                                {formatIsoToShortBrDate(item.publicationDate, item.formattedDate)}
                              </p>
                              <p
                                title={item.filePath}
                                className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-zinc-400"
                              >
                                {item.filePath}
                              </p>
                            </button>

                            <span
                              className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                                item.exists
                                  ? 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              }`}
                            >
                              {item.exists
                                ? `${item.documentCount} ${item.documentCount === 1 ? 'ato' : 'atos'} · ${item.totalPages} ${item.totalPages === 1 ? 'pág.' : 'págs.'}`
                                : 'Arquivo movido'}
                            </span>
                          </div>

                          {isSelected && (
                            <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                              <button
                                type="button"
                                disabled={!item.exists}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onUseRecentAsBase(item.filePath)
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                              >
                                <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                                Usar como base
                              </button>

                              <button
                                type="button"
                                disabled={!item.exists}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onOpenRecentProject(item.filePath)
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-blue-800 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 dark:bg-blue-600 dark:hover:bg-blue-500"
                              >
                                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                                Abrir
                              </button>
                            </div>
                          )}
                        </article>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Dropzone para arrastar arquivo .bo */}
              <button
                type="button"
                onClick={onOpenProjectDialog}
                className={`mt-3 flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-4 text-left transition focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none ${
                  isDragOverBo
                    ? 'border-blue-600 bg-blue-50 text-blue-900 dark:border-blue-400 dark:bg-blue-950/40 dark:text-blue-200'
                    : 'border-slate-300 bg-slate-50/70 text-slate-700 hover:border-slate-400 hover:bg-white dark:border-zinc-700 dark:bg-zinc-900/40 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:bg-zinc-900/80'
                }`}
              >
                <Upload
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 text-slate-500 dark:text-zinc-400"
                />
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-200">
                    Ou arraste um arquivo .bo para cá
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-zinc-400">
                    O projeto será aberto no editor.
                  </span>
                </div>
              </button>
            </section>
          </div>
        </div>
      </div>

      {/* Barra de status inferior */}
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white/80 px-5 py-2.5 text-[11px] text-slate-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
        <button
          type="button"
          onClick={onOpenHealthModal}
          className="inline-flex flex-wrap items-center gap-4 rounded px-1 py-0.5 transition hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none dark:hover:text-zinc-100"
        >
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                ghostscriptOk
                  ? 'bg-emerald-600 dark:bg-emerald-400'
                  : 'bg-red-600 dark:bg-red-400'
              }`}
            />
            {healthReport
              ? ghostscriptOk
                ? 'Ghostscript OK'
                : 'Ghostscript ausente'
              : 'Verificando Ghostscript...'}
          </span>

          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                templatesOk
                  ? 'bg-emerald-600 dark:bg-emerald-400'
                  : 'bg-amber-500 dark:bg-amber-400'
              }`}
            />
            {healthReport
              ? templatesOk
                ? 'Templates Vetoriais OK'
                : 'Templates ausentes'
              : 'Verificando Templates...'}
          </span>
        </button>

        <span>Prefeitura Municipal de Telêmaco Borba · Uso interno</span>
      </footer>
    </main>
  )
}
