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
import { ArrowUpDown, FilePlus2, UploadCloud } from 'lucide-react'
import type { DocumentItem } from '@shared/types'
import { DocumentCard } from './DocumentCard'

interface DocumentQueueProps {
  documents: DocumentItem[]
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
  documents,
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

  return (
    <section className="flex h-full flex-col border-r border-slate-200 bg-slate-50">
      {/* Barra superior da fila */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
        <div>
          <h2 className="text-sm font-bold text-slate-800">
            Fila de Atos Oficiais ({documents.length})
          </h2>
          <p className="text-[11px] text-slate-500">
            Capa (1) • Sumário ({tocPageCount} {tocPageCount === 1 ? 'pág.' : 'págs.'}) • Total:{' '}
            <strong>{totalPages}</strong> págs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSortByCategory}
            disabled={documents.length < 2}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            Ordenar por Categoria/Órgão
          </button>

          <button
            type="button"
            onClick={onAddFilesClick}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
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
        className={`mx-4 mt-3 flex cursor-pointer items-center justify-center gap-2.5 rounded-lg border-2 border-dashed px-4 py-3 text-center transition ${
          isDragOverFiles
            ? 'border-blue-600 bg-blue-50 text-blue-800'
            : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:bg-slate-50'
        }`}
      >
        <UploadCloud className="h-5 w-5 shrink-0 text-blue-600" />
        <span className="text-xs font-medium">
          Arraste e solte arquivos PDF do Windows Explorer aqui ou clique para selecionar
        </span>
      </div>

      {/* Lista ordenável */}
      <div className="flex-1 overflow-y-auto p-4">
        {documents.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-slate-200 bg-white p-6 text-center">
            <p className="text-sm font-medium text-slate-700">Nenhum documento na fila</p>
            <p className="mt-1 text-xs text-slate-500">
              Importe os PDFs dos atos oficiais para montar o sumário e visualizar a prévia do
              Boletim.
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
