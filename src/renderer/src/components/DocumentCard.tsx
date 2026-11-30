import React, { useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  FileWarning,
  GripVertical,
  RefreshCw,
  Trash2
} from 'lucide-react'
import { DEFAULT_CATEGORIES, type DocumentItem } from '@shared/types'

interface DocumentCardProps {
  doc: DocumentItem
  onUpdate: (id: string, patch: Partial<DocumentItem>) => void
  onReplaceFile: (id: string) => void
  onRemove: (id: string) => void
}

export const DocumentCard: React.FC<DocumentCardProps> = ({
  doc,
  onUpdate,
  onReplaceFile,
  onRemove
}) => {
  const [showDescription, setShowDescription] = useState(Boolean(doc.description))

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: doc.id
  })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition
  }

  const pageBadge =
    doc.startPage && doc.endPage
      ? doc.startPage === doc.endPage
        ? `Pág. ${doc.startPage}`
        : `Págs. ${doc.startPage}–${doc.endPage}`
      : `${doc.pageCount} pág(s)`

  const datalistId = `categories-${doc.id}`

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-lg border bg-white p-3 transition dark:bg-zinc-900 ${
        isDragging
          ? 'z-20 border-blue-500 opacity-90 shadow-lg'
          : 'border-slate-200 shadow-2xs dark:border-zinc-800'
      } ${doc.fileMissing ? 'border-amber-400 bg-amber-50/40 dark:border-amber-600/70 dark:bg-amber-950/20' : ''}`}
    >
      <div className="flex items-start gap-2">
        {/* Drag handle */}
        <button
          type="button"
          {...attributes}
          {...listeners}
          title="Arrastar para reordenar"
          className="mt-1 cursor-grab rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
        >
          <GripVertical className="h-4 w-4" />
        </button>

        <div className="min-w-0 flex-1 space-y-2">
          {/* Top row: arquivo original + badge de paginação */}
          <div className="flex items-center justify-between gap-2">
            <span
              className="truncate text-[11px] font-medium text-slate-500 dark:text-zinc-400"
              title={doc.filePath}
            >
              {doc.fileName} ({doc.pageCount} {doc.pageCount === 1 ? 'página' : 'páginas'})
            </span>
            <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              {pageBadge}
            </span>
          </div>

          {doc.fileMissing && (
            <div className="flex items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-100/70 px-2.5 py-1.5 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200">
              <span className="flex items-center gap-1.5 font-medium">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
                Arquivo não encontrado no disco
              </span>
              <button
                type="button"
                onClick={() => onReplaceFile(doc.id)}
                className="inline-flex items-center gap-1 rounded bg-amber-700 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-amber-800"
              >
                <FileWarning className="h-3 w-3" />
                Localizar
              </button>
            </div>
          )}

          {/* Título editável */}
          <input
            type="text"
            value={doc.title}
            onChange={(e) => onUpdate(doc.id, { title: e.target.value })}
            placeholder="Título do documento no sumário"
            className="h-8 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500"
          />

          {/* Categoria / Órgão (combobox com lista predefinida + digitação livre) */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-[180px] flex-1">
              <input
                type="text"
                list={datalistId}
                value={doc.category}
                onChange={(e) => onUpdate(doc.id, { category: e.target.value })}
                placeholder="Categoria / Órgão"
                className="h-7 w-full rounded-md border border-slate-300 bg-slate-50 px-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:focus:border-blue-500"
              />
              <datalist id={datalistId}>
                {DEFAULT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>

            <button
              type="button"
              onClick={() => setShowDescription((prev) => !prev)}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 px-2 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {showDescription ? (
                <>
                  <ChevronUp className="h-3 w-3" />
                  Ocultar ementa
                </>
              ) : (
                <>
                  <ChevronDown className="h-3 w-3" />
                  Ementa
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onReplaceFile(doc.id)}
              title="Substituir arquivo PDF mantendo posição e textos"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 px-2 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <RefreshCw className="h-3 w-3" />
              Substituir
            </button>

            <button
              type="button"
              onClick={() => onRemove(doc.id)}
              title="Remover da fila"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-red-200 px-2 text-[11px] font-medium text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>

          {/* Descrição / Ementa expansível */}
          {showDescription && (
            <textarea
              rows={2}
              value={doc.description ?? ''}
              onChange={(e) => onUpdate(doc.id, { description: e.target.value })}
              placeholder="Ementa ou resumo curto exibido abaixo do título no sumário (opcional)..."
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:focus:border-blue-500"
            />
          )}
        </div>
      </div>
    </div>
  )
}
