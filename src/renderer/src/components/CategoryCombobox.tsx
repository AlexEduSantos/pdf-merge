import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'

interface CategoryComboboxProps {
  value: string
  categories: string[]
  onChange: (nextValue: string) => void
  onFocus?: () => void
}

interface DropdownCoords {
  top?: number
  bottom?: number
  left: number
  width: number
}

export const CategoryCombobox: React.FC<CategoryComboboxProps> = ({
  value,
  categories,
  onChange,
  onFocus
}) => {
  const [open, setOpen] = useState(false)
  const [isFiltering, setIsFiltering] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const [coords, setCoords] = useState<DropdownCoords | null>(null)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const menuRef = useRef<HTMLUListElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const updatePosition = useCallback(() => {
    const el = rootRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const openUpward = spaceBelow < 220 && rect.top > spaceBelow

    setCoords(
      openUpward
        ? {
            bottom: window.innerHeight - rect.top + 4,
            left: rect.left,
            width: rect.width
          }
        : {
            top: rect.bottom + 4,
            left: rect.left,
            width: rect.width
          }
    )
  }, [])

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null)
      return
    }
    let rafId = 0
    const scheduleUpdate = (): void => {
      if (rafId) return
      rafId = window.requestAnimationFrame(() => {
        rafId = 0
        updatePosition()
      })
    }

    updatePosition()
    window.addEventListener('resize', scheduleUpdate)
    window.addEventListener('scroll', scheduleUpdate, true)
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', scheduleUpdate)
      window.removeEventListener('scroll', scheduleUpdate, true)
    }
  }, [open, updatePosition])

  useEffect(() => {
    if (!open) return
    const handleOutside = (e: MouseEvent): void => {
      const target = e.target as Node
      if (
        rootRef.current &&
        !rootRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false)
        setIsFiltering(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  const filteredCategories = useMemo(() => {
    if (!isFiltering) return categories
    const q = value.trim().toLowerCase()
    if (!q) return categories
    return categories.filter((c) => c.toLowerCase().includes(q))
  }, [categories, isFiltering, value])

  const selectCategory = (cat: string): void => {
    onChange(cat)
    setOpen(false)
    setIsFiltering(false)
    setHighlightedIndex(-1)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) {
        setOpen(true)
        setIsFiltering(false)
        setHighlightedIndex(0)
      } else {
        setHighlightedIndex((idx) =>
          filteredCategories.length === 0 ? -1 : (idx + 1) % filteredCategories.length
        )
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (open && filteredCategories.length > 0) {
        setHighlightedIndex((idx) => (idx <= 0 ? filteredCategories.length - 1 : idx - 1))
      }
    } else if (e.key === 'Enter' && open && highlightedIndex >= 0) {
      e.preventDefault()
      const picked = filteredCategories[highlightedIndex]
      if (picked) selectCategory(picked)
    } else if (e.key === 'Escape' && open) {
      e.preventDefault()
      setOpen(false)
      setIsFiltering(false)
    }
  }

  return (
    <div
      ref={rootRef}
      className="relative inline-block w-56 max-w-full"
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className={`flex h-7 items-center rounded-md border transition ${
          open
            ? 'border-blue-600 bg-white ring-2 ring-blue-600/15 dark:border-blue-500 dark:bg-zinc-900 dark:ring-blue-500/20'
            : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:border-zinc-600'
        }`}
      >
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          value={value}
          onFocus={() => {
            onFocus?.()
            setOpen(true)
            setIsFiltering(false)
            setHighlightedIndex(-1)
          }}
          onChange={(e) => {
            onChange(e.target.value)
            setOpen(true)
            setIsFiltering(true)
            setHighlightedIndex(0)
          }}
          onKeyDown={handleKeyDown}
          placeholder="Categoria / Órgão"
          className="h-full min-w-0 flex-1 bg-transparent px-2 text-xs font-medium text-slate-700 placeholder:text-slate-500 focus:outline-none dark:text-zinc-200 dark:placeholder:text-zinc-400"
        />

        <button
          type="button"
          tabIndex={-1}
          aria-label="Abrir lista de categorias"
          onClick={() => {
            onFocus?.()
            setOpen((prev) => {
              const next = !prev
              if (next) {
                setIsFiltering(false)
                setHighlightedIndex(-1)
                inputRef.current?.focus()
              }
              return next
            })
          }}
          className="flex h-full items-center justify-center px-1.5 text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200"
        >
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {open &&
        coords &&
        createPortal(
          <ul
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              width: coords.width
            }}
            className="z-50 max-h-52 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-xl ring-1 ring-black/5 dark:border-zinc-700 dark:bg-zinc-900 dark:ring-white/10"
          >
            {filteredCategories.length === 0 ? (
              <li className="px-2.5 py-1.5 text-[11px] text-slate-500 dark:text-zinc-400">
                Pressione Enter ou continue digitando para usar{' '}
                <strong className="text-slate-700 dark:text-zinc-200">&ldquo;{value}&rdquo;</strong>
              </li>
            ) : (
              filteredCategories.map((cat, idx) => {
                const isCurrent = cat.toLowerCase() === value.trim().toLowerCase()
                const isHighlighted = idx === highlightedIndex
                return (
                  <li key={cat} role="option" aria-selected={isCurrent}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        selectCategory(cat)
                      }}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      className={`flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs transition ${
                        isHighlighted
                          ? 'bg-slate-100 text-slate-900 dark:bg-zinc-800 dark:text-white'
                          : isCurrent
                            ? 'bg-blue-50/70 font-semibold text-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-zinc-200 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <span className="truncate">{cat}</span>
                      {isCurrent && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                      )}
                    </button>
                  </li>
                )
              })
            )}
          </ul>,
          document.body
        )}
    </div>
  )
}
