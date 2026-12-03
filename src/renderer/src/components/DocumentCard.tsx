import React from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AlertTriangle, FileWarning, GripVertical, RefreshCw, Trash2 } from 'lucide-react'
import type { DocumentItem } from '@shared/types'
import { CategoryCombobox } from './CategoryCombobox'

interface DocumentCardProps {
  doc: DocumentItem
  categories: string[]
  isSelected: boolean
  onSelect: (doc: DocumentItem) => void
  onUpdate: (id: string, patch: Partial<DocumentItem>) => void
  onReplaceFile: (id: string) => void
  onRemove: (id: string) => void
}

export const DocumentCard: React.FC<DocumentCardProps> = React.memo(({
  doc,
  categories,
  isSelected,
  onSelect,
  onUpdate,
  onReplaceFile,
  onRemove
}) => {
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

  const docLabel = doc.title.trim() || doc.fileName

  return (
    <article
      ref={setNodeRef}
      style={style}
      aria-label={docLabel}
      aria-current={isSelected ? 'true' : undefined}
      onClick={() => onSelect(doc)}
      className={`cursor-pointer rounded-xl border bg-white p-3 transition dark:bg-zinc-900 ${
        isDragging
          ? 'z-20 border-blue-500 opacity-90 shadow-lg'
          : isSelected
            ? 'border-ink-slate ring-1 ring-ink-slate/15 shadow-xs dark:border-blue-500 dark:ring-blue-500/20'
            : 'border-slate-200/90 hover:border-slate-300 shadow-2xs dark:border-zinc-800 dark:hover:border-zinc-700'
      } ${doc.fileMissing ? 'border-amber-400 bg-amber-50/40 dark:border-amber-600/70 dark:bg-amber-950/20' : ''}`}
    >
      {/* Linha 1: Drag handle + Título + Badge de páginas */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          aria-label={`Reordenar ${docLabel}`}
          title="Arrastar para reordenar"
          className="-ml-1 inline-flex h-7 w-7 shrink-0 touch-none cursor-grab items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none active:cursor-grabbing dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
        >
          <GripVertical aria-hidden="true" className="h-4 w-4" />
        </button>

        <input
          type="text"
          aria-label={`Título do documento ${doc.fileName}`}
          value={doc.title}
          onChange={(e) => onUpdate(doc.id, { title: e.target.value })}
          onFocus={() => onSelect(doc)}
          placeholder="Título do documento no sumário"
          className="h-7 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1.5 text-sm font-bold text-slate-900 hover:border-slate-200 focus:border-blue-600 focus:bg-white focus:outline-none dark:text-zinc-100 dark:hover:border-zinc-700 dark:focus:border-blue-500 dark:focus:bg-zinc-950"
        />

        <span
          className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
            isSelected
              ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-200'
              : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300'
          }`}
        >
          {pageBadge}
        </span>
      </div>

      {doc.fileMissing && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-2 flex items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-100/70 px-2.5 py-1.5 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200"
        >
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

      {/* Linha 2: Categoria / Órgão */}
      <div className="mt-2">
        <CategoryCombobox
          value={doc.category}
          categories={categories}
          onChange={(nextCategory) => onUpdate(doc.id, { category: nextCategory })}
          onFocus={() => onSelect(doc)}
        />
      </div>

      {/* Linha 3: Ementa / Descrição */}
      <div className="mt-2">
        <textarea
          rows={2}
          aria-label={`Ementa do documento ${docLabel}`}
          value={doc.description ?? ''}
          onChange={(e) => onUpdate(doc.id, { description: e.target.value })}
          onFocus={() => onSelect(doc)}
          placeholder="Ementa ou resumo exibido no sumário (opcional)..."
          className="w-full resize-none rounded-md border border-transparent bg-transparent px-1 py-0.5 text-xs leading-relaxed text-slate-600 hover:border-slate-200 focus:border-blue-600 focus:bg-white focus:outline-none dark:text-zinc-400 dark:hover:border-zinc-700 dark:focus:border-blue-500 dark:focus:bg-zinc-950"
        />
      </div>

      {/* Rodapé do card: contagem de páginas + ações */}
      <div className="mt-1.5 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-zinc-800">
        <span
          className="truncate text-[11px] text-slate-500 dark:text-zinc-400"
          title={doc.filePath}
        >
          {doc.pageCount} {doc.pageCount === 1 ? 'página anexada' : 'páginas anexadas'} •{' '}
          {doc.fileName}
        </span>

        <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => onReplaceFile(doc.id)}
            aria-label={`Substituir arquivo PDF de ${docLabel}`}
            title="Substituir arquivo PDF mantendo posição e textos"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onRemove(doc.id)}
            aria-label={`Remover ${docLabel} da fila`}
            title="Remover da fila"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition hover:bg-red-50 hover:text-red-600 focus-visible:ring-2 focus-visible:ring-red-600/60 focus-visible:outline-none dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
          >
            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  )
})
DocumentCard.displayName = 'DocumentCard'
