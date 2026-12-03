import React, { useEffect, useId, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, CheckCircle2, FileUp, Plus, Trash2, X, XCircle } from 'lucide-react'
import type { LayoutConfig, SystemHealthReport } from '@shared/types'

export type ActiveModal =
  | null
  | 'categories'
  | 'layout'
  | 'shortcuts'
  | 'guide'
  | 'health'
  | 'about'

interface ModalShellProps {
  title: string
  onClose: () => void
  children: React.ReactNode
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

const ModalShell: React.FC<ModalShellProps> = ({ title, onClose, children }) => {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement | null
    const dialogEl = dialogRef.current
    if (dialogEl) {
      const firstFocusable = dialogEl.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
      ;(firstFocusable ?? dialogEl).focus()
    }

    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        )
        if (focusables.length === 0) {
          e.preventDefault()
          return
        }
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      previousFocusRef.current?.focus()
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-xl border border-slate-200 bg-white shadow-2xl focus:outline-none dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-zinc-800">
          <h3 id={titleId} className="text-sm font-bold text-slate-900 dark:text-zinc-100">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Fechar ${title}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-5 text-xs text-slate-700 dark:text-zinc-300">
          {children}
        </div>
      </div>
    </div>
  )
}

interface CategoriesModalProps {
  categories: string[]
  onSave: (updated: string[]) => void
  onClose: () => void
}

export const CategoriesModal: React.FC<CategoriesModalProps> = ({
  categories,
  onSave,
  onClose
}) => {
  const [list, setList] = useState<Array<{ id: string; name: string }>>(() =>
    categories.map((name) => ({ id: crypto.randomUUID(), name }))
  )
  const [newCat, setNewCat] = useState('')

  const move = (idx: number, dir: -1 | 1): void => {
    const target = idx + dir
    if (target < 0 || target >= list.length) return
    const copy = [...list]
    ;[copy[idx], copy[target]] = [copy[target], copy[idx]]
    setList(copy)
  }

  const add = (): void => {
    const trimmed = newCat.trim()
    if (!trimmed) return
    if (list.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) return
    setList([...list, { id: crypto.randomUUID(), name: trimmed }])
    setNewCat('')
  }

  return (
    <ModalShell title="Gerenciar Categorias / Órgãos" onClose={onClose}>
      <p className="mb-3 text-slate-500 dark:text-zinc-400">
        Defina a ordem de prioridade usada ao clicar em <strong>Ordenar</strong> e nas sugestões de
        cada documento.
      </p>

      <div className="space-y-1.5">
        {list.map((item, idx) => (
          <div
            key={item.id}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-950"
          >
            <span className="w-5 text-center text-[11px] font-semibold text-slate-500 tabular-nums dark:text-zinc-400">
              {idx + 1}
            </span>
            <input
              type="text"
              aria-label={`Nome da categoria ${idx + 1}`}
              value={item.name}
              onChange={(e) => {
                const nextName = e.target.value
                setList((prev) =>
                  prev.map((entry) => (entry.id === item.id ? { ...entry, name: nextName } : entry))
                )
              }}
              className="h-7 flex-1 rounded border border-transparent bg-transparent px-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none dark:text-zinc-100 dark:focus:border-blue-500 dark:focus:bg-zinc-900"
            />
            <button
              type="button"
              disabled={idx === 0}
              aria-label={`Mover ${item.name} para cima`}
              onClick={() => move(idx, -1)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 hover:bg-white focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none disabled:opacity-30 dark:text-zinc-300 dark:hover:bg-zinc-800"
              title="Mover para cima"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={idx === list.length - 1}
              aria-label={`Mover ${item.name} para baixo`}
              onClick={() => move(idx, 1)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 hover:bg-white focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none disabled:opacity-30 dark:text-zinc-300 dark:hover:bg-zinc-800"
              title="Mover para baixo"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Remover categoria ${item.name}`}
              onClick={() => setList((prev) => prev.filter((entry) => entry.id !== item.id))}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-red-600 hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-600/60 focus-visible:outline-none dark:text-red-400 dark:hover:bg-red-950/40"
              title="Remover categoria"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <div className="mt-3 flex gap-2">
        <input
          type="text"
          value={newCat}
          onChange={(e) => setNewCat(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') add()
          }}
          placeholder="Nova categoria ou órgão..."
          className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500"
        />
        <button
          type="button"
          onClick={add}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
        >
          <Plus className="h-3.5 w-3.5" />
          Adicionar
        </button>
      </div>

      <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-zinc-800">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => {
            onSave(list.map((c) => c.name.trim()).filter(Boolean))
            onClose()
          }}
          className="rounded-lg bg-ink-slate px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          Salvar Ordem
        </button>
      </div>
    </ModalShell>
  )
}

interface LayoutModalProps {
  initialConfig: LayoutConfig | null
  onRetryLoad?: () => void
  onSaved: (config: LayoutConfig) => void
  onClose: () => void
}

export const LayoutModal: React.FC<LayoutModalProps> = ({
  initialConfig,
  onRetryLoad,
  onSaved,
  onClose
}) => {
  const [config, setConfig] = useState<LayoutConfig | null>(initialConfig)
  const [status, setStatus] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setConfig(initialConfig)
  }, [initialConfig])

  if (!config) {
    return (
      <ModalShell title="Configurações de Layout e Templates" onClose={onClose}>
        <div className="space-y-3">
          <p className="text-slate-600 dark:text-zinc-400">
            Não foi possível carregar o arquivo <code>layout.config.json</code>. Verifique se ele
            existe na pasta do aplicativo e tente novamente.
          </p>
          <div className="flex justify-end gap-2">
            {onRetryLoad && (
              <button
                type="button"
                onClick={onRetryLoad}
                className="rounded-lg bg-ink-slate px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Tentar novamente
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Fechar
            </button>
          </div>
        </div>
      </ModalShell>
    )
  }

  const handleReplace = async (kind: 'cover' | 'header'): Promise<void> => {
    setErrorMsg(null)
    try {
      const res = await window.boletimApi.replaceTemplate(kind)
      if (!res.canceled) {
        setStatus(
          kind === 'cover'
            ? 'Template de capa atualizado com sucesso!'
            : 'Template de cabeçalho atualizado com sucesso!'
        )
        onSaved(config)
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao substituir template.')
    }
  }

  const handleSave = async (): Promise<void> => {
    setSaving(true)
    setErrorMsg(null)
    try {
      await window.boletimApi.saveLayoutConfig(config)
      onSaved(config)
      onClose()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao salvar layout.config.json.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalShell title="Configurações de Layout e Templates" onClose={onClose}>
      <div className="space-y-4">
        <div>
          <h4 className="mb-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
            Templates Vetoriais (PDF)
          </h4>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void handleReplace('cover')}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FileUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              Trocar Capa (PDF)
            </button>
            <button
              type="button"
              onClick={() => void handleReplace('header')}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FileUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              Trocar Cabeçalho (PDF)
            </button>
          </div>
          {status && (
            <p role="status" className="mt-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              {status}
            </p>
          )}
          {errorMsg && (
            <p role="alert" className="mt-2 text-[11px] font-medium text-red-700 dark:text-red-400">
              {errorMsg}
            </p>
          )}
        </div>

        <div className="border-t border-slate-100 pt-3 dark:border-zinc-800">
          <h4 className="mb-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
            Margens de Segurança e Cabeçalho (pt)
          </h4>
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ['height', 'Altura do Cabeçalho (HEADER_HEIGHT)'],
                ['marginTopBelowHeader', 'Margem abaixo do Cabeçalho'],
                ['marginBottom', 'Margem Inferior (MARGIN_BOTTOM)'],
                ['marginLeft', 'Margem Esquerda'],
                ['marginRight', 'Margem Direita']
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">
                  {label}
                </span>
                <input
                  type="number"
                  value={config.header[field]}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      header: {
                        ...config.header,
                        [field]: Number(e.target.value) || 0
                      }
                    })
                  }
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-zinc-800">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="rounded-lg bg-ink-slate px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          {saving ? 'Salvando...' : 'Aplicar e Atualizar'}
        </button>
      </div>
    </ModalShell>
  )
}

export const ShortcutsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const shortcuts: [string, string][] = [
    ['Ctrl + N', 'Nova Edição'],
    ['Ctrl + O', 'Abrir Projeto (.bo / .boletim.json)'],
    ['Ctrl + S', 'Salvar Projeto (.bo)'],
    ['Ctrl + Shift + S', 'Salvar Como...'],
    ['Ctrl + I', 'Adicionar PDFs à Fila'],
    ['Ctrl + E', 'Exportar Boletim (Web / 150 DPI)'],
    ['Ctrl + Shift + E', 'Exportar Boletim (Impressão / 300 DPI)'],
    ['Ctrl + Z / Ctrl + Y', 'Desfazer / Refazer alterações na fila'],
    ['Ctrl + 1 / 2 / 3', 'Ir para Capa / Sumário / Primeiro Ato'],
    ['Ctrl + + / - / 0', 'Aumentar / Diminuir / Ajustar Zoom'],
    ['Scroll sobre o Preview', 'Avançar ou voltar página'],
    ['F5', 'Atualizar Pré-visualização']
  ]

  return (
    <ModalShell title="Atalhos de Teclado" onClose={onClose}>
      <div className="divide-y divide-slate-100 dark:divide-zinc-800">
        {shortcuts.map(([keys, desc]) => (
          <div key={keys} className="flex items-center justify-between py-2">
            <span className="text-slate-700 dark:text-zinc-300">{desc}</span>
            <kbd className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-200 dark:ring-zinc-700">
              {keys}
            </kbd>
          </div>
        ))}
      </div>
    </ModalShell>
  )
}

export const GuideModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <ModalShell title="Guia Rápido de Diagramação" onClose={onClose}>
    <div className="space-y-3 leading-relaxed">
      <div>
        <h4 className="font-bold text-slate-900 dark:text-zinc-100">
          Alinhamento Automático (Bottom-Center)
        </h4>
        <p className="mt-0.5 text-slate-600 dark:text-zinc-400">
          Documentos em formato retrato são redimensionados proporcionalmente para caber na área
          útil abaixo do cabeçalho e ancorados na margem inferior, preservando assinaturas e sem
          cortes ou distorção.
        </p>
      </div>
      <div>
        <h4 className="font-bold text-slate-900 dark:text-zinc-100">
          Páginas Horizontais (Paisagem)
        </h4>
        <p className="mt-0.5 text-slate-600 dark:text-zinc-400">
          Páginas em paisagem (ex.: tabelas orçamentárias) não sofrem rotação forçada: são ajustadas
          à largura útil e posicionadas logo abaixo do cabeçalho vetorial.
        </p>
      </div>
      <div>
        <h4 className="font-bold text-slate-900 dark:text-zinc-100">
          Sumário em Duas Passadas (Two-Pass)
        </h4>
        <p className="mt-0.5 text-slate-600 dark:text-zinc-400">
          Caso o sumário ultrapasse 1 página, toda a numeração dos atos subsequentes é recalculada
          automaticamente antes da composição final.
        </p>
      </div>
      <div>
        <h4 className="font-bold text-slate-900 dark:text-zinc-100">Modo Complementar</h4>
        <p className="mt-0.5 text-slate-600 dark:text-zinc-400">
          Ao ativar o switch <strong>Complementar</strong>, o sufixo <code>- Complementar</code> é
          adicionado automaticamente após o número da edição na capa e no cabeçalho de todas as
          páginas internas (ex.: <em>Edição 2001 - Complementar</em>).
        </p>
      </div>
    </div>
  </ModalShell>
)

export const HealthModal: React.FC<{
  report: SystemHealthReport | null
  onOpenLogs: () => void
  onClose: () => void
}> = ({ report, onOpenLogs, onClose }) => {
  const rows = report
    ? [
        {
          label: 'Ghostscript (gswin64c.exe)',
          ok: report.ghostscriptAvailable,
          detail: report.ghostscriptPath
        },
        {
          label: 'Template da Capa (capa-template.pdf)',
          ok: report.coverTemplateAvailable,
          detail: report.coverTemplatePath
        },
        {
          label: 'Template do Cabeçalho (cabecalho-template.pdf)',
          ok: report.headerTemplateAvailable,
          detail: report.headerTemplatePath
        },
        {
          label: 'Configuração de Layout (layout.config.json)',
          ok: report.layoutConfigAvailable,
          detail: report.layoutConfigPath
        }
      ]
    : []

  return (
    <ModalShell title="Integridade do Sistema" onClose={onClose}>
      {!report ? (
        <p className="text-slate-500 dark:text-zinc-400">Executando diagnóstico local...</p>
      ) : (
        <div className="space-y-2.5">
          {rows.map((r) => (
            <div
              key={r.label}
              className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-zinc-800 dark:bg-zinc-950"
            >
              {r.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              )}
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 dark:text-zinc-100">{r.label}</div>
                <div className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
                  {r.detail}
                </div>
              </div>
            </div>
          ))}

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-zinc-800">
            <span className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
              Logs: {report.logsPath}
            </span>
            <button
              type="button"
              onClick={onOpenLogs}
              className="shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Abrir Pasta de Logs
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  )
}

export const AboutModal: React.FC<{ version: string; onClose: () => void }> = ({
  version,
  onClose
}) => (
  <ModalShell title="Sobre o Gerador de Boletim Oficial" onClose={onClose}>
    <div className="space-y-3">
      <div>
        <h4 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
          Gerador de Boletim Oficial — v{version}
        </h4>
        <p className="mt-1 text-slate-600 dark:text-zinc-400">
          Ferramenta desktop offline desenvolvida por <strong>Alex Eduardo dos Santos</strong> para
          a equipe de Comunicação da{' '}
          <strong>Prefeitura Municipal de Telêmaco Borba — Paraná</strong>.
        </p>
      </div>
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mb-1 text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
          Tecnologias Open-Source
        </div>
        <ul className="list-disc space-y-0.5 pl-4 text-slate-600 dark:text-zinc-400">
          <li>Electron &amp; React + TypeScript + Tailwind CSS</li>
          <li>pdf-lib &amp; @pdf-lib/fontkit (composição vetorial)</li>
          <li>pdfjs-dist (pré-visualização offline)</li>
          <li>adm-zip &amp; electron-log (pacotes .bo e logs rotativos)</li>
          <li>Ghostscript (sanitização e otimização Web/Impressão)</li>
        </ul>
      </div>
    </div>
  </ModalShell>
)

export interface AppModalHostProps {
  activeModal: ActiveModal
  categories: string[]
  layoutConfig: LayoutConfig | null
  healthReport: SystemHealthReport | null
  appVersion: string
  onSaveCategories: (updated: string[]) => void
  onRetryLayoutLoad: () => void
  onSavedLayout: (updated: LayoutConfig) => void
  onOpenLogs: () => void
  onClose: () => void
}

const AppModalHost: React.FC<AppModalHostProps> = ({
  activeModal,
  categories,
  layoutConfig,
  healthReport,
  appVersion,
  onSaveCategories,
  onRetryLayoutLoad,
  onSavedLayout,
  onOpenLogs,
  onClose
}) => {
  if (!activeModal) return null
  if (activeModal === 'categories') {
    return <CategoriesModal categories={categories} onSave={onSaveCategories} onClose={onClose} />
  }
  if (activeModal === 'layout') {
    return (
      <LayoutModal
        initialConfig={layoutConfig}
        onRetryLoad={onRetryLayoutLoad}
        onSaved={onSavedLayout}
        onClose={onClose}
      />
    )
  }
  if (activeModal === 'shortcuts') {
    return <ShortcutsModal onClose={onClose} />
  }
  if (activeModal === 'guide') {
    return <GuideModal onClose={onClose} />
  }
  if (activeModal === 'health') {
    return <HealthModal report={healthReport} onOpenLogs={onOpenLogs} onClose={onClose} />
  }
  return <AboutModal version={appVersion} onClose={onClose} />
}

export default AppModalHost
