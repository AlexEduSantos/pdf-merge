import React, { useState } from 'react'
import {
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy
} from '@dnd-kit/sortable'
import { ArrowUpDown, Plus, UploadCloud } from 'lucide-react'
import type { DocumentItem, EditionMetadata } from '@shared/types'
import { DocumentCard } from './DocumentCard'
import { EditionConfigCard } from './EditionConfigCard'

interface DocumentQueueProps {
  side?: 'left' | 'right'
  metadata: EditionMetadata
  onChangeMetadata: (updated: EditionMetadata) => void
  onDateChange: (isoDate: string) => void
  onEditionChange: (editionNumber: string) => void
  documents: DocumentItem[]
  categories: string[]
  selectedDocumentId: string | null
  onSelectDocument: (doc: DocumentItem) => void
  includeCover: boolean
  includeToc: boolean
  tocPageCount: number
  totalPages: number
  onAddFilesClick: () => void
  onDropFiles: (filePaths: string[]) => void
  onReorder: (activeId: string, overId: string) => void
  onSortByCategory: () => void
  onUpdateDocument: (id: string, patch: Partial<DocumentItem>) => void
  onReplaceFile: (id: string) => void
  onRemoveDocument: (id: string) => void
}

export const DocumentQueue: React.FC<DocumentQueueProps> = ({
  side = 'left',
  metadata,
  onChangeMetadata,
  onDateChange,
  onEditionChange,
  documents,
  categories,
  selectedDocumentId,
  onSelectDocument,
  includeCover,
  includeToc,
  tocPageCount,
  totalPages,
  onAddFilesClick,
  onDropFiles,
  onReorder,
  onSortByCategory,
  onUpdateDocument,
  onReplaceFile,
  onRemoveDocument
}) => {
  const [isDragOverFiles, setIsDragOverFiles] = useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleDragEnd = (event: DragEndEvent): void => {
    const { active, over } = event
    if (over && active.id !== over.id) {
      onReorder(String(active.id), String(over.id))
    }
  }

  const handleFileDragOver = (e: React.DragEvent<HTMLDivElement>): void => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOverFiles(true)
  }

  const handleFileDragLeave = (e: React.DragEvent<HTMLDivElement>): void => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOverFiles(false)
  }

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>): void => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOverFiles(false)

    const droppedFiles = Array.from(e.dataTransfer.files)
    const pdfPaths = droppedFiles
      .map((file) => window.boletimApi.getPathForFile(file))
      .filter((p) => p && p.toLowerCase().endsWith('.pdf'))

    if (pdfPaths.length > 0) {
      onDropFiles(pdfPaths)
    }
  }

  const structureParts: string[] = []
  if (includeCover) structureParts.push('Capa')
  if (includeToc) {
    structureParts.push(tocPageCount > 1 ? `Sumário (${tocPageCount} págs.)` : 'Sumário')
  }
  const structureSummary =
    structureParts.length > 0 ? structureParts.join(' + ') : 'Somente atos oficiais'

  return (
    <section
      className={`flex h-full flex-col ${
        side === 'right' ? 'border-l' : 'border-r'
      } border-slate-200 bg-slate-50/70 dark:border-zinc-800 dark:bg-zinc-950`}
    >
      {/* Bloco Configuração da Edição */}
      <div className="shrink-0 p-4 pb-3">
        <EditionConfigCard
          metadata={metadata}
          onChangeMetadata={onChangeMetadata}
          onDateChange={onDateChange}
          onEditionChange={onEditionChange}
        />
      </div>

      {/* Barra superior da fila */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 pt-1 pb-2.5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-100">Atos Oficiais</h2>
            <span className="inline-flex min-w-[22px] items-center justify-center rounded-full bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-bold text-slate-700 tabular-nums dark:bg-zinc-800 dark:text-zinc-300">
              {documents.length}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-zinc-400">
            {structureSummary} • Total:{' '}
            <strong className="font-semibold text-slate-700 dark:text-zinc-200">
              {totalPages} {totalPages === 1 ? 'pág.' : 'págs.'}
            </strong>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSortByCategory}
            disabled={documents.length < 2}
            title="Ordenar por Categoria/Órgão"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
            Ordenar
          </button>

          <button
            type="button"
            onClick={onAddFilesClick}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-ink-slate px-3 text-xs font-semibold text-white shadow-2xs transition hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-blue-600/60 focus-visible:outline-none dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Adicionar PDFs
          </button>
        </div>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={handleFileDragOver}
        onDragLeave={handleFileDragLeave}
        onDrop={handleFileDrop}
        onClick={onAddFilesClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onAddFilesClick()
        }}
        className={`mx-4 mb-3 flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-2.5 text-center transition ${
          isDragOverFiles
            ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-400 dark:bg-blue-950/40 dark:text-blue-200'
            : 'border-slate-300 bg-white/80 text-slate-600 hover:border-slate-400 hover:bg-white dark:border-zinc-700 dark:bg-zinc-900/60 dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:bg-zinc-900'
        }`}
      >
        <UploadCloud aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-500 dark:text-zinc-400" />
        <span className="text-xs font-medium">
          Arraste PDFs do Explorer aqui ou{' '}
          <span className="font-semibold text-blue-800 underline underline-offset-2 dark:text-blue-400">
            procure
          </span>
        </span>
      </div>

      {/* Lista ordenável */}
      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {documents.length === 0 ? (
          <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-6 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-sm font-medium text-slate-700 dark:text-zinc-200">
              Nenhum documento na fila
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              Importe os PDFs dos atos oficiais para montar o Boletim e visualizar a prévia.
            </p>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={documents.map((d) => d.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2.5">
                {documents.map((doc) => (
                  <DocumentCard
                    key={doc.id}
                    doc={doc}
                    categories={categories}
                    isSelected={doc.id === selectedDocumentId}
                    onSelect={onSelectDocument}
                    onUpdate={onUpdateDocument}
                    onReplaceFile={onReplaceFile}
                    onRemove={onRemoveDocument}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>
    </section>
  )
}
