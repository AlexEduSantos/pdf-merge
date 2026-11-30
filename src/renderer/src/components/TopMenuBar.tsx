import React, { useEffect, useRef, useState } from 'react'
import {
  Download,
  FilePlus,
  FileText,
  FolderOpen,
  LogOut,
  Monitor,
  Moon,
  Printer,
  Save,
  Sun
} from 'lucide-react'
import type { ExportProfile, ThemePreference } from '@shared/types'

interface TopMenuBarProps {
  editionNumber: string
  projectFilePath?: string
  hasDocuments: boolean
  isExporting: boolean
  theme: ThemePreference
  onChangeTheme: (theme: ThemePreference) => void
  onNewProject: () => void
  onOpenProject: () => void
  onSaveProject: () => void
  onExportPdf: (profile: ExportProfile) => void
  onQuit: () => void
}

export const TopMenuBar: React.FC<TopMenuBarProps> = ({
  editionNumber,
  projectFilePath,
  hasDocuments,
  isExporting,
  theme,
  onChangeTheme,
  onNewProject,
  onOpenProject,
  onSaveProject,
  onExportPdf,
  onQuit
}) => {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!menuOpen) return

    const handleClickOutside = (event: MouseEvent): void => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  const runAction = (fn: () => void): void => {
    setMenuOpen(false)
    fn()
  }

  const projectName = projectFilePath ? projectFilePath.split(/[\\/]/).pop() : null

  return (
    <header className="app-drag relative z-40 flex h-9 shrink-0 items-center justify-between border-b border-slate-200 bg-slate-50 px-2.5 pr-[144px] text-slate-700 select-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
      {/* Esquerda: Ícone + Menu Arquivos */}
      <div className="app-no-drag flex items-center gap-1" ref={menuRef}>
        <div className="mr-1 flex h-6 w-6 items-center justify-center rounded-md bg-blue-800 text-white dark:bg-blue-700">
          <FileText className="h-3.5 w-3.5" />
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              menuOpen
                ? 'bg-slate-200/90 text-slate-900 dark:bg-zinc-700/80 dark:text-white'
                : 'text-slate-700 hover:bg-slate-200/70 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            Arquivos
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute top-full left-0 mt-1 w-64 rounded-lg border border-slate-200 bg-white py-1.5 shadow-xl ring-1 ring-black/5 dark:border-zinc-700 dark:bg-zinc-900 dark:ring-white/5"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => runAction(onNewProject)}
                className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <span className="flex items-center gap-2.5">
                  <FilePlus className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Novo
                </span>
                <span className="text-[10px] text-slate-400 dark:text-zinc-500">Ctrl+N</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => runAction(onOpenProject)}
                className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <span className="flex items-center gap-2.5">
                  <FolderOpen className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Abrir projeto...
                </span>
                <span className="text-[10px] text-slate-400 dark:text-zinc-500">Ctrl+O</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => runAction(onSaveProject)}
                className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <span className="flex items-center gap-2.5">
                  <Save className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Salvar projeto
                </span>
                <span className="text-[10px] text-slate-400 dark:text-zinc-500">Ctrl+S</span>
              </button>

              <div className="my-1.5 border-t border-slate-200 dark:border-zinc-800" />

              <div className="px-3 pb-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase dark:text-zinc-500">
                Exportar PDF
              </div>

              <button
                type="button"
                role="menuitem"
                disabled={!hasDocuments || isExporting}
                onClick={() => runAction(() => onExportPdf('web'))}
                className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <span className="flex items-center gap-2.5">
                  <Download className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  Exportar Web / Portal (~150 DPI)
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={!hasDocuments || isExporting}
                onClick={() => runAction(() => onExportPdf('print'))}
                className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <span className="flex items-center gap-2.5">
                  <Printer className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  Exportar Impressão (300 DPI)
                </span>
              </button>

              <div className="my-1.5 border-t border-slate-200 dark:border-zinc-800" />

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
                  ).map(({ value, label, icon: Icon }) => {
                    const active = theme === value
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => onChangeTheme(value)}
                        className={`flex items-center justify-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium transition ${
                          active
                            ? 'bg-white text-slate-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="my-1.5 border-t border-slate-200 dark:border-zinc-800" />

              <button
                type="button"
                role="menuitem"
                onClick={() => runAction(onQuit)}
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
      </div>

      {/* Centro: Título da janela / edição ativa */}
      <div className="pointer-events-none truncate px-4 text-xs font-medium text-slate-500 dark:text-zinc-400">
        Boletim Oficial — Edição {editionNumber || '—'}
        {projectName ? ` • ${projectName}` : ''}
      </div>

      {/* Espaçador direito (os botões nativos ficam no padding-right) */}
      <div className="w-8" />
    </header>
  )
}
