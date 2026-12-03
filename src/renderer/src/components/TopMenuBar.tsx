import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowUpDown,
  BookOpen,
  Check,
  ChevronRight,
  Clock,
  Download,
  FileArchive,
  FilePlus,
  FilePlus2,
  FolderOpen,
  FolderSearch,
  Home,
  Info,
  Keyboard,
  LayoutTemplate,
  LogOut,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  PanelLeft,
  PanelRight,
  Printer,
  Redo2,
  RefreshCw,
  Ruler,
  Save,
  ShieldCheck,
  Sliders,
  Sun,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut
} from 'lucide-react'
import type { ExportProfile, ThemePreference } from '@shared/types'
import brasaoIcon from '../assets/brasao-small.png'

export type WorkspaceLayout = 'tools-left' | 'tools-right'

const MENU_ORDER = ['arquivos', 'editar', 'exibir', 'ajuda'] as const
type MenuId = (typeof MENU_ORDER)[number]

interface TopMenuBarProps {
  isWelcomeView: boolean
  editionNumber: string
  projectFilePath?: string
  isDirty: boolean
  hasDocuments: boolean
  missingFilesCount: number
  isExporting: boolean
  includeCover: boolean
  includeToc: boolean
  canUndo: boolean
  canRedo: boolean
  showGuides: boolean
  workspaceLayout: WorkspaceLayout
  recentProjects: string[]
  theme: ThemePreference
  onChangeTheme: (theme: ThemePreference) => void
  // Arquivos
  onGoToWelcome: () => void
  onNewProject: () => void
  onOpenProject: () => void
  onOpenRecentProject: (filePath: string) => void
  onClearRecentProjects: () => void
  onSaveProject: () => void
  onSaveProjectAs: () => void
  onAddPdfs: () => void
  onRelocateMissingFiles: () => void
  onExportPdf: (profile: ExportProfile) => void
  onQuit: () => void
  // Editar
  onUndo: () => void
  onRedo: () => void
  onSortByCategory: () => void
  onClearQueue: () => void
  onOpenCategoriesModal: () => void
  onOpenLayoutModal: () => void
  // Exibir
  onJumpToCover: () => void
  onJumpToToc: () => void
  onJumpToFirstAct: () => void
  onZoomIn: () => void
  onZoomOut: () => void
  onFitToScreen: () => void
  onZoomReset100: () => void
  onToggleGuides: () => void
  onChangeWorkspaceLayout: (layout: WorkspaceLayout) => void
  onRefreshPreview: () => void
  // Ajuda
  onOpenShortcutsModal: () => void
  onOpenGuideModal: () => void
  onOpenHealthModal: () => void
  onExportDiagnosticZip: () => void
  onOpenLogsFolder: () => void
  onOpenAboutModal: () => void
}

export const TopMenuBar: React.FC<TopMenuBarProps> = ({
  isWelcomeView,
  editionNumber,
  projectFilePath,
  isDirty,
  hasDocuments,
  missingFilesCount,
  isExporting,
  includeCover,
  includeToc,
  canUndo,
  canRedo,
  showGuides,
  workspaceLayout,
  recentProjects,
  theme,
  onChangeTheme,
  onGoToWelcome,
  onNewProject,
  onOpenProject,
  onOpenRecentProject,
  onClearRecentProjects,
  onSaveProject,
  onSaveProjectAs,
  onAddPdfs,
  onRelocateMissingFiles,
  onExportPdf,
  onQuit,
  onUndo,
  onRedo,
  onSortByCategory,
  onClearQueue,
  onOpenCategoriesModal,
  onOpenLayoutModal,
  onJumpToCover,
  onJumpToToc,
  onJumpToFirstAct,
  onZoomIn,
  onZoomOut,
  onFitToScreen,
  onZoomReset100,
  onToggleGuides,
  onChangeWorkspaceLayout,
  onRefreshPreview,
  onOpenShortcutsModal,
  onOpenGuideModal,
  onOpenHealthModal,
  onExportDiagnosticZip,
  onOpenLogsFolder,
  onOpenAboutModal
}) => {
  const [openMenu, setOpenMenu] = useState<MenuId | null>(null)
  const [recentOpen, setRecentOpen] = useState(false)
  const menuBarRef = useRef<HTMLElement | null>(null)
  const activeMenuRef = useRef<HTMLDivElement | null>(null)
  const triggerRefs = useRef<Record<MenuId, HTMLButtonElement | null>>({
    arquivos: null,
    editar: null,
    exibir: null,
    ajuda: null
  })

  const closeMenu = useCallback(
    (restoreFocus = false) => {
      const prev = openMenu
      setOpenMenu(null)
      setRecentOpen(false)
      if (restoreFocus && prev) {
        triggerRefs.current[prev]?.focus()
      }
    },
    [openMenu]
  )

  useEffect(() => {
    if (!openMenu) {
      setRecentOpen(false)
      return
    }

    const handleClickOutside = (event: MouseEvent): void => {
      if (menuBarRef.current && !menuBarRef.current.contains(event.target as Node)) {
        closeMenu(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeMenu(true)
        return
      }

      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        // Permite abrir/fechar submenu Projetos Recentes com seta quando focado nele
        const activeEl = document.activeElement as HTMLElement | null
        if (event.key === 'ArrowRight' && activeEl?.dataset.submenu === 'recent') {
          event.preventDefault()
          setRecentOpen(true)
          return
        }
        event.preventDefault()
        const idx = MENU_ORDER.indexOf(openMenu)
        const nextIdx =
          event.key === 'ArrowRight'
            ? (idx + 1) % MENU_ORDER.length
            : (idx - 1 + MENU_ORDER.length) % MENU_ORDER.length
        const nextMenu = MENU_ORDER[nextIdx]
        setOpenMenu(nextMenu)
        triggerRefs.current[nextMenu]?.focus()
        return
      }

      if (
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp' ||
        event.key === 'Home' ||
        event.key === 'End'
      ) {
        const container = activeMenuRef.current
        if (!container) return
        const items = Array.from(
          container.querySelectorAll<HTMLButtonElement>(
            'button[role="menuitem"]:not([disabled]), button[role="menuitemcheckbox"]:not([disabled]), button[role="menuitemradio"]:not([disabled])'
          )
        )
        if (items.length === 0) return
        event.preventDefault()
        const currentIdx = items.indexOf(document.activeElement as HTMLButtonElement)
        if (event.key === 'Home') {
          items[0].focus()
        } else if (event.key === 'End') {
          items[items.length - 1].focus()
        } else if (event.key === 'ArrowDown') {
          items[currentIdx < 0 ? 0 : (currentIdx + 1) % items.length].focus()
        } else {
          items[currentIdx <= 0 ? items.length - 1 : currentIdx - 1].focus()
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [openMenu, closeMenu])

  const run = (fn: () => void): void => {
    setOpenMenu(null)
    setRecentOpen(false)
    fn()
  }

  const projectName = projectFilePath
    ? projectFilePath.split(/[\\/]/).pop()
    : `edicao_${editionNumber || 'nova'}.bo`

  const triggerBaseClass =
    'rounded-md px-2.5 py-1 text-xs font-medium transition focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none'
  const itemClass =
    'flex w-full items-center justify-between gap-4 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus-visible:bg-zinc-800'
  const shortcutClass = 'shrink-0 text-[11px] font-medium text-slate-500 dark:text-zinc-400'
  const dividerClass = 'my-1 border-t border-slate-200 dark:border-zinc-800'

  const handleTriggerKeyDown = (menuId: MenuId, e: React.KeyboardEvent<HTMLButtonElement>): void => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpenMenu(menuId)
      window.requestAnimationFrame(() => {
        const firstItem = activeMenuRef.current?.querySelector<HTMLButtonElement>(
          'button[role="menuitem"]:not([disabled]), button[role="menuitemcheckbox"]:not([disabled]), button[role="menuitemradio"]:not([disabled])'
        )
        firstItem?.focus()
      })
    }
  }

  return (
    <header className="relative z-40 shrink-0 select-none">
      {/* Linha 1: Titlebar escura estilo desktop */}
      <div className="app-drag flex h-[34px] items-center justify-between bg-civic-navy px-3 pr-[144px] text-slate-100">
        <div className="flex items-center gap-2">
          <img
            src={brasaoIcon}
            alt="Brasão de Telêmaco Borba"
            width={16}
            height={16}
            className="h-4 w-4 shrink-0 object-contain"
          />
          <span className="text-xs font-semibold tracking-tight text-white">Boletim Oficial</span>
        </div>

        <div className="flex min-w-0 items-center gap-2 px-4">
          <span className="truncate text-[11px] font-medium text-slate-300">
            Gerador de Boletim Oficial — Telêmaco Borba —{' '}
            <span className="text-slate-100">{isWelcomeView ? 'Início' : projectName}</span>
          </span>

          {!isWelcomeView &&
            (isDirty ? (
              <span
                role="status"
                title="Existem alterações não salvas neste projeto"
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-400/35"
              >
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Não salvo
              </span>
            ) : (
              <span
                role="status"
                title="Todas as alterações estão salvas"
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-200 ring-1 ring-emerald-400/35"
              >
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Salvo
              </span>
            ))}
        </div>

        <div className="w-6" />
      </div>

      {/* Linha 2: Barra de Menus (Arquivos, Editar, Exibir, Ajuda) */}
      <nav
        ref={menuBarRef}
        role="menubar"
        aria-label="Menu principal"
        className="flex h-9 items-center gap-1 border-b border-slate-200 bg-white px-2.5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        {/* 1. Menu Arquivos */}
        <div className="relative">
          <button
            ref={(el) => {
              triggerRefs.current.arquivos = el
            }}
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={openMenu === 'arquivos'}
            onClick={() => setOpenMenu((m) => (m === 'arquivos' ? null : 'arquivos'))}
            onKeyDown={(e) => handleTriggerKeyDown('arquivos', e)}
            onMouseEnter={() => {
              if (openMenu) setOpenMenu('arquivos')
            }}
            className={`${triggerBaseClass} ${
              openMenu === 'arquivos'
                ? 'bg-slate-100 text-slate-900 dark:bg-zinc-800 dark:text-white'
                : 'text-slate-700 hover:bg-slate-100/80 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            Arquivos
          </button>

          {openMenu === 'arquivos' && (
            <div
              ref={activeMenuRef}
              role="menu"
              aria-label="Menu Arquivos"
              className="absolute top-full left-0 mt-1 w-80 rounded-lg border border-slate-200 bg-white py-1.5 shadow-xl ring-1 ring-black/5 dark:border-zinc-700 dark:bg-zinc-900 dark:ring-white/5"
            >
              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView}
                onClick={() => run(onGoToWelcome)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Home aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Tela Inicial
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => run(onNewProject)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <FilePlus aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Nova Edição
                </span>
                <span className={shortcutClass}>Ctrl+N</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => run(onOpenProject)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <FolderOpen aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Abrir Projeto...
                </span>
                <span className={shortcutClass}>Ctrl+O</span>
              </button>

              {/* Submenu Projetos Recentes */}
              <div
                className="relative"
                onMouseEnter={() => setRecentOpen(true)}
                onMouseLeave={() => setRecentOpen(false)}
              >
                <button
                  type="button"
                  role="menuitem"
                  data-submenu="recent"
                  aria-haspopup="menu"
                  aria-expanded={recentOpen}
                  onClick={() => setRecentOpen((prev) => !prev)}
                  className={itemClass}
                >
                  <span className="flex items-center gap-2.5">
                    <Clock aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                    Projetos Recentes
                  </span>
                  <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                </button>

                {recentOpen && (
                  <div
                    role="menu"
                    aria-label="Projetos Recentes"
                    className="absolute top-full left-0 z-10 mt-1 w-72 max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200 bg-white py-1.5 shadow-xl ring-1 ring-black/5 sm:top-0 sm:left-full sm:mt-0 sm:ml-1 dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    {recentProjects.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-slate-500 dark:text-zinc-400">
                        Nenhum projeto recente
                      </div>
                    ) : (
                      <>
                        {recentProjects.map((fp) => {
                          const fileName = fp.split(/[\\/]/).pop() ?? fp
                          return (
                            <button
                              key={fp}
                              type="button"
                              role="menuitem"
                              title={fp}
                              onClick={() => run(() => onOpenRecentProject(fp))}
                              className="flex w-full flex-col px-3 py-1.5 text-left hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:outline-none dark:hover:bg-zinc-800 dark:focus-visible:bg-zinc-800"
                            >
                              <span className="truncate text-xs font-medium text-slate-700 dark:text-zinc-200">
                                {fileName}
                              </span>
                              <span className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
                                {fp}
                              </span>
                            </button>
                          )
                        })}
                        <div role="separator" className={dividerClass} />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => run(onClearRecentProjects)}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50 focus-visible:bg-red-50 focus-visible:outline-none dark:text-red-400 dark:hover:bg-red-950/40 dark:focus-visible:bg-red-950/40"
                        >
                          <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                          Limpar lista
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div role="separator" className={dividerClass} />

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView}
                onClick={() => run(onSaveProject)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Save aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Salvar Projeto
                </span>
                <span className={shortcutClass}>Ctrl+S</span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView}
                onClick={() => run(onSaveProjectAs)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Save aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Salvar Como...
                </span>
                <span className={shortcutClass}>Ctrl+Shift+S</span>
              </button>

              <div role="separator" className={dividerClass} />

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView}
                onClick={() => run(onAddPdfs)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <FilePlus2 aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Adicionar PDFs à Fila...
                </span>
                <span className={shortcutClass}>Ctrl+I</span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView}
                onClick={() => run(onRelocateMissingFiles)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  Relocar Arquivos Ausentes...
                </span>
                {missingFilesCount > 0 && (
                  <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-800 tabular-nums dark:bg-amber-900/50 dark:text-amber-300">
                    {missingFilesCount}
                  </span>
                )}
              </button>

              <div role="separator" className={dividerClass} />

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView || !hasDocuments || isExporting}
                onClick={() => run(() => onExportPdf('web'))}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Download aria-hidden="true" className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  Exportar Boletim (Web / 150 DPI)...
                </span>
                <span className={shortcutClass}>Ctrl+E</span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView || !hasDocuments || isExporting}
                onClick={() => run(() => onExportPdf('compact'))}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Minimize2
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400"
                  />
                  Exportar (Alta Compressão · ≤ 15 MB)...
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView || !hasDocuments || isExporting}
                onClick={() => run(() => onExportPdf('print'))}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Printer aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Exportar Boletim (300 DPI)...
                </span>
                <span className={shortcutClass}>Ctrl+Shift+E</span>
              </button>

              <div role="separator" className={dividerClass} />

              <div className="px-3 py-1" role="group" aria-label="Selecionar tema">
                <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
                  Tema
                </div>
                <div className="grid grid-cols-3 gap-1 rounded-md bg-slate-100 p-0.5 dark:bg-zinc-800">
                  {(
                    [
                      { value: 'light', label: 'Claro', icon: Sun },
                      { value: 'dark', label: 'Escuro', icon: Moon },
                      { value: 'system', label: 'Sistema', icon: Monitor }
                    ] as const
                  ).map(({ value, label, icon: Icon }) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={theme === value}
                      onClick={() => onChangeTheme(value)}
                      className={`flex items-center justify-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium transition focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none ${
                        theme === value
                          ? 'bg-white text-slate-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-zinc-100'
                      }`}
                    >
                      <Icon aria-hidden="true" className="h-3 w-3" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div role="separator" className={dividerClass} />

              <button
                type="button"
                role="menuitem"
                onClick={() => run(onQuit)}
                className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-red-700 hover:bg-red-50 focus-visible:bg-red-50 focus-visible:outline-none dark:text-red-400 dark:hover:bg-red-950/40 dark:focus-visible:bg-red-950/40"
              >
                <span className="flex items-center gap-2.5">
                  <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
                  Sair
                </span>
                <span className="text-[11px] font-medium text-red-600 dark:text-red-400">
                  Alt+F4
                </span>
              </button>
            </div>
          )}
        </div>

        {/* 2. Menu Editar */}
        <div className="relative">
          <button
            ref={(el) => {
              triggerRefs.current.editar = el
            }}
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={openMenu === 'editar'}
            onClick={() => setOpenMenu((m) => (m === 'editar' ? null : 'editar'))}
            onKeyDown={(e) => handleTriggerKeyDown('editar', e)}
            onMouseEnter={() => {
              if (openMenu) setOpenMenu('editar')
            }}
            className={`${triggerBaseClass} ${
              openMenu === 'editar'
                ? 'bg-slate-100 text-slate-900 dark:bg-zinc-800 dark:text-white'
                : 'text-slate-700 hover:bg-slate-100/80 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            Editar
          </button>

          {openMenu === 'editar' && (
            <div
              ref={activeMenuRef}
              role="menu"
              aria-label="Menu Editar"
              className="absolute top-full left-0 mt-1 w-72 rounded-lg border border-slate-200 bg-white py-1.5 shadow-xl ring-1 ring-black/5 dark:border-zinc-700 dark:bg-zinc-900"
            >
              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView || !canUndo}
                onClick={() => run(onUndo)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Undo2 aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Desfazer
                </span>
                <span className={shortcutClass}>Ctrl+Z</span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView || !canRedo}
                onClick={() => run(onRedo)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Redo2 aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Refazer
                </span>
                <span className={shortcutClass}>Ctrl+Y</span>
              </button>

              <div role="separator" className={dividerClass} />

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView || !hasDocuments}
                onClick={() => run(onSortByCategory)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <ArrowUpDown aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Ordenar Atos por Categoria/Órgão
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView || !hasDocuments}
                onClick={() => run(onClearQueue)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Trash2 aria-hidden="true" className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
                  Limpar Fila de Atos
                </span>
              </button>

              <div role="separator" className={dividerClass} />

              <button
                type="button"
                role="menuitem"
                onClick={() => run(onOpenCategoriesModal)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Sliders aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Gerenciar Categorias/Órgãos...
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => run(onOpenLayoutModal)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <LayoutTemplate aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Configurações de Layout e Templates...
                </span>
              </button>
            </div>
          )}
        </div>

        {/* 3. Menu Exibir */}
        <div className="relative">
          <button
            ref={(el) => {
              triggerRefs.current.exibir = el
            }}
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={openMenu === 'exibir'}
            onClick={() => setOpenMenu((m) => (m === 'exibir' ? null : 'exibir'))}
            onKeyDown={(e) => handleTriggerKeyDown('exibir', e)}
            onMouseEnter={() => {
              if (openMenu) setOpenMenu('exibir')
            }}
            className={`${triggerBaseClass} ${
              openMenu === 'exibir'
                ? 'bg-slate-100 text-slate-900 dark:bg-zinc-800 dark:text-white'
                : 'text-slate-700 hover:bg-slate-100/80 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            Exibir
          </button>

          {openMenu === 'exibir' && (
            <div
              ref={activeMenuRef}
              role="menu"
              aria-label="Menu Exibir"
              className="absolute top-full left-0 mt-1 w-80 rounded-lg border border-slate-200 bg-white py-1.5 shadow-xl ring-1 ring-black/5 dark:border-zinc-700 dark:bg-zinc-900"
            >
              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView || !includeCover}
                onClick={() => run(onJumpToCover)}
                className={itemClass}
              >
                <span>Ir para Capa</span>
                <span className={shortcutClass}>Ctrl+1</span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView || !includeToc}
                onClick={() => run(onJumpToToc)}
                className={itemClass}
              >
                <span>Ir para Sumário</span>
                <span className={shortcutClass}>Ctrl+2</span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView || !hasDocuments}
                onClick={() => run(onJumpToFirstAct)}
                className={itemClass}
              >
                <span>Ir para Primeiro Ato Oficial</span>
                <span className={shortcutClass}>Ctrl+3</span>
              </button>

              <div role="separator" className={dividerClass} />

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView}
                onClick={() => run(onZoomIn)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <ZoomIn aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Aumentar Zoom
                </span>
                <span className={shortcutClass}>Ctrl++</span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView}
                onClick={() => run(onZoomOut)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <ZoomOut aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Diminuir Zoom
                </span>
                <span className={shortcutClass}>Ctrl+-</span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView}
                onClick={() => run(onFitToScreen)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Maximize2 aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Ajustar Página à Tela
                </span>
                <span className={shortcutClass}>Ctrl+0</span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView}
                onClick={() => run(onZoomReset100)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="inline-block w-3.5 text-center text-[11px] font-bold text-slate-500 dark:text-zinc-400"
                  >
                    1:1
                  </span>
                  Tamanho Real (100%)
                </span>
              </button>

              <div role="separator" className={dividerClass} />

              <div className="px-3 pt-1 pb-1 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
                Posição do Layout
              </div>

              <button
                type="button"
                role="menuitemradio"
                aria-checked={workspaceLayout === 'tools-left'}
                onClick={() => run(() => onChangeWorkspaceLayout('tools-left'))}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <PanelLeft aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Ferramentas à Esquerda / Preview à Direita
                </span>
                {workspaceLayout === 'tools-left' && (
                  <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                )}
              </button>

              <button
                type="button"
                role="menuitemradio"
                aria-checked={workspaceLayout === 'tools-right'}
                onClick={() => run(() => onChangeWorkspaceLayout('tools-right'))}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <PanelRight aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Preview à Esquerda / Ferramentas à Direita
                </span>
                {workspaceLayout === 'tools-right' && (
                  <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                )}
              </button>

              <div role="separator" className={dividerClass} />

              <button
                type="button"
                role="menuitemcheckbox"
                disabled={isWelcomeView}
                aria-checked={showGuides}
                onClick={() => run(onToggleGuides)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Ruler aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Exibir Guias de Margem e Cabeçalho
                </span>
                {showGuides && (
                  <Check aria-hidden="true" className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                )}
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={isWelcomeView}
                onClick={() => run(onRefreshPreview)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <RefreshCw aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Atualizar Pré-visualização
                </span>
                <span className={shortcutClass}>F5</span>
              </button>
            </div>
          )}
        </div>

        {/* 4. Menu Ajuda */}
        <div className="relative">
          <button
            ref={(el) => {
              triggerRefs.current.ajuda = el
            }}
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={openMenu === 'ajuda'}
            onClick={() => setOpenMenu((m) => (m === 'ajuda' ? null : 'ajuda'))}
            onKeyDown={(e) => handleTriggerKeyDown('ajuda', e)}
            onMouseEnter={() => {
              if (openMenu) setOpenMenu('ajuda')
            }}
            className={`${triggerBaseClass} ${
              openMenu === 'ajuda'
                ? 'bg-slate-100 text-slate-900 dark:bg-zinc-800 dark:text-white'
                : 'text-slate-700 hover:bg-slate-100/80 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            Ajuda
          </button>

          {openMenu === 'ajuda' && (
            <div
              ref={activeMenuRef}
              role="menu"
              aria-label="Menu Ajuda"
              className="absolute top-full left-0 mt-1 w-72 rounded-lg border border-slate-200 bg-white py-1.5 shadow-xl ring-1 ring-black/5 dark:border-zinc-700 dark:bg-zinc-900"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => run(onOpenShortcutsModal)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Keyboard aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Atalhos de Teclado
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => run(onOpenGuideModal)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <BookOpen aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Guia Rápido de Diagramação
                </span>
              </button>

              <div role="separator" className={dividerClass} />

              <button
                type="button"
                role="menuitem"
                onClick={() => run(onOpenHealthModal)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Verificar Integridade do Sistema
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => run(onExportDiagnosticZip)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <FileArchive aria-hidden="true" className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  Exportar Pacote de Diagnóstico (.zip)
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => run(onOpenLogsFolder)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <FolderSearch aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Abrir Pasta de Logs / Temporários
                </span>
              </button>

              <div role="separator" className={dividerClass} />

              <button
                type="button"
                role="menuitem"
                onClick={() => run(onOpenAboutModal)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Info aria-hidden="true" className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Sobre o Gerador de Boletim Oficial
                </span>
              </button>
            </div>
          )}
        </div>
      </nav>
    </header>
  )
}
