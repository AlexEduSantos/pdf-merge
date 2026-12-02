import React, { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowUpDown,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  FileArchive,
  FilePlus,
  FilePlus2,
  FolderOpen,
  FolderSearch,
  Info,
  Keyboard,
  LayoutTemplate,
  LogOut,
  Maximize2,
  Monitor,
  Moon,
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
import brasaoIcon from '../../../../resources/icon.png'

type MenuId = 'arquivos' | 'editar' | 'exibir' | 'ajuda'

interface TopMenuBarProps {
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
  recentProjects: string[]
  theme: ThemePreference
  onChangeTheme: (theme: ThemePreference) => void
  // Arquivos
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
  recentProjects,
  theme,
  onChangeTheme,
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
  const menuBarRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!openMenu) {
      setRecentOpen(false)
      return
    }

    const handleClickOutside = (event: MouseEvent): void => {
      if (menuBarRef.current && !menuBarRef.current.contains(event.target as Node)) {
        setOpenMenu(null)
      }
    }
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setOpenMenu(null)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [openMenu])

  const run = (fn: () => void): void => {
    setOpenMenu(null)
    fn()
  }

  const projectName = projectFilePath
    ? projectFilePath.split(/[\\/]/).pop()
    : `edicao_${editionNumber || 'nova'}.bo`

  const itemClass =
    'flex w-full items-center justify-between gap-4 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45 dark:text-zinc-200 dark:hover:bg-zinc-800'
  const shortcutClass = 'shrink-0 text-[10px] text-slate-400 dark:text-zinc-500'
  const dividerClass = 'my-1 border-t border-slate-200 dark:border-zinc-800'

  return (
    <div className="relative z-40 shrink-0 select-none">
      {/* Linha 1: Titlebar escura estilo desktop */}
      <div className="app-drag flex h-[34px] items-center justify-between bg-[#18202c] px-3 pr-[144px] text-slate-100">
        <div className="flex items-center gap-2">
          <img
            src={brasaoIcon}
            alt="Brasão de Telêmaco Borba"
            className="h-4 w-4 shrink-0 object-contain"
          />
          <span className="text-xs font-semibold tracking-tight text-white">Boletim Oficial</span>
        </div>

        <div className="flex min-w-0 items-center gap-2 px-4">
          <span className="truncate text-[11px] font-medium text-slate-300">
            Gerador de Boletim Oficial — Telêmaco Borba —{' '}
            <span className="text-slate-100">{projectName}</span>
          </span>

          {isDirty ? (
            <span
              title="Existem alterações não salvas neste projeto"
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300 ring-1 ring-amber-400/30"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              Não salvo
            </span>
          ) : (
            <span
              title="Todas as alterações estão salvas"
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Salvo
            </span>
          )}
        </div>

        <div className="w-6" />
      </div>

      {/* Linha 2: Barra de Menus (Arquivos, Editar, Exibir, Ajuda) */}
      <nav
        ref={menuBarRef}
        aria-label="Menu principal"
        className="flex h-9 items-center gap-1 border-b border-slate-200 bg-white px-2.5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        {/* 1. Menu Arquivos */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'arquivos' ? null : 'arquivos'))}
            onMouseEnter={() => {
              if (openMenu) setOpenMenu('arquivos')
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              openMenu === 'arquivos'
                ? 'bg-slate-100 text-slate-900 dark:bg-zinc-800 dark:text-white'
                : 'text-slate-700 hover:bg-slate-100/80 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            Arquivos
            <ChevronDown className="h-3 w-3 opacity-60" />
          </button>

          {openMenu === 'arquivos' && (
            <div className="absolute top-full left-0 mt-1 w-72 rounded-lg border border-slate-200 bg-white py-1.5 shadow-xl ring-1 ring-black/5 dark:border-zinc-700 dark:bg-zinc-900 dark:ring-white/5">
              <button type="button" onClick={() => run(onNewProject)} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <FilePlus className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Nova Edição
                </span>
                <span className={shortcutClass}>Ctrl+N</span>
              </button>

              <button type="button" onClick={() => run(onOpenProject)} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <FolderOpen className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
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
                  onClick={() => setRecentOpen((prev) => !prev)}
                  className={itemClass}
                >
                  <span className="flex items-center gap-2.5">
                    <Clock className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                    Projetos Recentes
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                </button>

                {recentOpen && (
                  <div className="absolute top-0 left-full ml-1 w-72 rounded-lg border border-slate-200 bg-white py-1.5 shadow-xl ring-1 ring-black/5 dark:border-zinc-700 dark:bg-zinc-900">
                    {recentProjects.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-slate-400 dark:text-zinc-500">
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
                              title={fp}
                              onClick={() => run(() => onOpenRecentProject(fp))}
                              className="flex w-full flex-col px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-zinc-800"
                            >
                              <span className="truncate text-xs font-medium text-slate-700 dark:text-zinc-200">
                                {fileName}
                              </span>
                              <span className="truncate text-[10px] text-slate-400 dark:text-zinc-500">
                                {fp}
                              </span>
                            </button>
                          )
                        })}
                        <div className={dividerClass} />
                        <button
                          type="button"
                          onClick={() => run(onClearRecentProjects)}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Limpar lista
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className={dividerClass} />

              <button type="button" onClick={() => run(onSaveProject)} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <Save className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Salvar Projeto
                </span>
                <span className={shortcutClass}>Ctrl+S</span>
              </button>

              <button type="button" onClick={() => run(onSaveProjectAs)} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <Save className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Salvar Como...
                </span>
                <span className={shortcutClass}>Ctrl+Shift+S</span>
              </button>

              <div className={dividerClass} />

              <button type="button" onClick={() => run(onAddPdfs)} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <FilePlus2 className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Adicionar PDFs à Fila...
                </span>
                <span className={shortcutClass}>Ctrl+I</span>
              </button>

              <button
                type="button"
                onClick={() => run(onRelocateMissingFiles)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
                  Relocar Arquivos Ausentes...
                </span>
                {missingFilesCount > 0 && (
                  <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                    {missingFilesCount}
                  </span>
                )}
              </button>

              <div className={dividerClass} />

              <button
                type="button"
                disabled={!hasDocuments || isExporting}
                onClick={() => run(() => onExportPdf('web'))}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Download className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  Exportar Boletim (Web / 150 DPI)...
                </span>
                <span className={shortcutClass}>Ctrl+E</span>
              </button>

              <button
                type="button"
                disabled={!hasDocuments || isExporting}
                onClick={() => run(() => onExportPdf('print'))}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Printer className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Exportar Boletim (300 DPI)...
                </span>
                <span className={shortcutClass}>Ctrl+Shift+E</span>
              </button>

              <div className={dividerClass} />

              <div className="px-3 py-1">
                <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase dark:text-zinc-500">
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
                      onClick={() => onChangeTheme(value)}
                      className={`flex items-center justify-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium transition ${
                        theme === value
                          ? 'bg-white text-slate-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className={dividerClass} />

              <button
                type="button"
                onClick={() => run(onQuit)}
                className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <span className="flex items-center gap-2.5">
                  <LogOut className="h-3.5 w-3.5" />
                  Sair
                </span>
                <span className="text-[10px] text-red-400/80">Alt+F4</span>
              </button>
            </div>
          )}
        </div>

        {/* 2. Menu Editar */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'editar' ? null : 'editar'))}
            onMouseEnter={() => {
              if (openMenu) setOpenMenu('editar')
            }}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              openMenu === 'editar'
                ? 'bg-slate-100 text-slate-900 dark:bg-zinc-800 dark:text-white'
                : 'text-slate-700 hover:bg-slate-100/80 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            Editar
          </button>

          {openMenu === 'editar' && (
            <div className="absolute top-full left-0 mt-1 w-72 rounded-lg border border-slate-200 bg-white py-1.5 shadow-xl ring-1 ring-black/5 dark:border-zinc-700 dark:bg-zinc-900">
              <button
                type="button"
                disabled={!canUndo}
                onClick={() => run(onUndo)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Undo2 className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Desfazer
                </span>
                <span className={shortcutClass}>Ctrl+Z</span>
              </button>

              <button
                type="button"
                disabled={!canRedo}
                onClick={() => run(onRedo)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Redo2 className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Refazer
                </span>
                <span className={shortcutClass}>Ctrl+Y</span>
              </button>

              <div className={dividerClass} />

              <button
                type="button"
                disabled={!hasDocuments}
                onClick={() => run(onSortByCategory)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <ArrowUpDown className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Ordenar Atos por Categoria/Órgão
                </span>
              </button>

              <button
                type="button"
                disabled={!hasDocuments}
                onClick={() => run(onClearQueue)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Trash2 className="h-3.5 w-3.5 text-red-500" />
                  Limpar Fila de Atos
                </span>
              </button>

              <div className={dividerClass} />

              <button
                type="button"
                onClick={() => run(onOpenCategoriesModal)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Sliders className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Gerenciar Categorias/Órgãos...
                </span>
              </button>

              <button type="button" onClick={() => run(onOpenLayoutModal)} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <LayoutTemplate className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Configurações de Layout e Templates...
                </span>
              </button>
            </div>
          )}
        </div>

        {/* 3. Menu Exibir */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'exibir' ? null : 'exibir'))}
            onMouseEnter={() => {
              if (openMenu) setOpenMenu('exibir')
            }}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              openMenu === 'exibir'
                ? 'bg-slate-100 text-slate-900 dark:bg-zinc-800 dark:text-white'
                : 'text-slate-700 hover:bg-slate-100/80 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            Exibir
          </button>

          {openMenu === 'exibir' && (
            <div className="absolute top-full left-0 mt-1 w-72 rounded-lg border border-slate-200 bg-white py-1.5 shadow-xl ring-1 ring-black/5 dark:border-zinc-700 dark:bg-zinc-900">
              <button
                type="button"
                disabled={!includeCover}
                onClick={() => run(onJumpToCover)}
                className={itemClass}
              >
                <span>Ir para Capa</span>
                <span className={shortcutClass}>Ctrl+1</span>
              </button>

              <button
                type="button"
                disabled={!includeToc}
                onClick={() => run(onJumpToToc)}
                className={itemClass}
              >
                <span>Ir para Sumário</span>
                <span className={shortcutClass}>Ctrl+2</span>
              </button>

              <button
                type="button"
                disabled={!hasDocuments}
                onClick={() => run(onJumpToFirstAct)}
                className={itemClass}
              >
                <span>Ir para Primeiro Ato Oficial</span>
                <span className={shortcutClass}>Ctrl+3</span>
              </button>

              <div className={dividerClass} />

              <button type="button" onClick={() => run(onZoomIn)} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <ZoomIn className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Aumentar Zoom
                </span>
                <span className={shortcutClass}>Ctrl++</span>
              </button>

              <button type="button" onClick={() => run(onZoomOut)} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <ZoomOut className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Diminuir Zoom
                </span>
                <span className={shortcutClass}>Ctrl+-</span>
              </button>

              <button type="button" onClick={() => run(onFitToScreen)} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <Maximize2 className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Ajustar Página à Tela
                </span>
                <span className={shortcutClass}>Ctrl+0</span>
              </button>

              <button type="button" onClick={() => run(onZoomReset100)} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <span className="inline-block w-3.5 text-center text-[10px] font-bold text-slate-500">
                    1:1
                  </span>
                  Tamanho Real (100%)
                </span>
              </button>

              <div className={dividerClass} />

              <button type="button" onClick={() => run(onToggleGuides)} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <Ruler className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Exibir Guias de Margem e Cabeçalho
                </span>
                {showGuides && <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />}
              </button>

              <button type="button" onClick={() => run(onRefreshPreview)} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <RefreshCw className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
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
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'ajuda' ? null : 'ajuda'))}
            onMouseEnter={() => {
              if (openMenu) setOpenMenu('ajuda')
            }}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              openMenu === 'ajuda'
                ? 'bg-slate-100 text-slate-900 dark:bg-zinc-800 dark:text-white'
                : 'text-slate-700 hover:bg-slate-100/80 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            Ajuda
          </button>

          {openMenu === 'ajuda' && (
            <div className="absolute top-full left-0 mt-1 w-72 rounded-lg border border-slate-200 bg-white py-1.5 shadow-xl ring-1 ring-black/5 dark:border-zinc-700 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => run(onOpenShortcutsModal)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Keyboard className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Atalhos de Teclado
                </span>
              </button>

              <button type="button" onClick={() => run(onOpenGuideModal)} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <BookOpen className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Guia Rápido de Diagramação
                </span>
              </button>

              <div className={dividerClass} />

              <button type="button" onClick={() => run(onOpenHealthModal)} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Verificar Integridade do Sistema
                </span>
              </button>

              <button
                type="button"
                onClick={() => run(onExportDiagnosticZip)}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <FileArchive className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  Exportar Pacote de Diagnóstico (.zip)
                </span>
              </button>

              <button type="button" onClick={() => run(onOpenLogsFolder)} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <FolderSearch className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Abrir Pasta de Logs / Temporários
                </span>
              </button>

              <div className={dividerClass} />

              <button type="button" onClick={() => run(onOpenAboutModal)} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <Info className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Sobre o Gerador de Boletim Oficial
                </span>
              </button>
            </div>
          )}
        </div>
      </nav>
    </div>
  )
}
