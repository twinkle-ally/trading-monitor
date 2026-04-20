import { useState, useRef, useEffect, useCallback } from 'react'
import { Search, X, Loader2 } from 'lucide-react'
import { searchStocks } from '../api/client'
import type { StockSearchItem } from '../types'

interface Props {
  onSelect: (item: StockSearchItem) => void
}

export default function StockSearch({ onSelect }: Props) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<StockSearchItem[]>([])
  const [searching, setSearching] = useState(false)
  const [open, setOpen] = useState(false)
  const [activeIdx, setActiveIdx] = useState(-1)

  const wrapRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const doSearch = useCallback(async (q: string) => {
    // Cancel previous in-flight request
    abortRef.current?.abort()
    abortRef.current = new AbortController()

    if (!q.trim()) {
      setResults([])
      setSearching(false)
      setOpen(false)
      return
    }

    setSearching(true)
    try {
      const r = await searchStocks(q.trim())
      setResults(r)
      setOpen(r.length > 0)
      setActiveIdx(-1)
    } catch {
      // aborted or network error — keep previous results visible
    } finally {
      setSearching(false)
    }
  }, [])

  const handleChange = (v: string) => {
    setQuery(v)
    setActiveIdx(-1)

    // Show searching indicator immediately (no blank state)
    if (v.trim()) setSearching(true)

    // Debounce 200ms
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => doSearch(v), 200)
  }

  const handleClear = () => {
    setQuery('')
    setResults([])
    setOpen(false)
    setSearching(false)
    if (timerRef.current) clearTimeout(timerRef.current)
    abortRef.current?.abort()
    inputRef.current?.focus()
  }

  const select = (item: StockSearchItem) => {
    onSelect(item)
    setQuery('')
    setResults([])
    setOpen(false)
    setSearching(false)
  }

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open || results.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIdx(i => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIdx(i => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault()
      select(results[activeIdx])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div ref={wrapRef} className="relative w-72">
      {/* Input */}
      <div className={`flex items-center gap-2 bg-surface border rounded-lg px-3 py-2 transition-colors ${open ? 'border-accent' : 'border-border'}`}>
        {searching
          ? <Loader2 size={15} className="text-accent animate-spin shrink-0" />
          : <Search size={15} className="text-muted shrink-0" />
        }
        <input
          ref={inputRef}
          value={query}
          onChange={e => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => { if (results.length > 0) setOpen(true) }}
          placeholder="搜索代码或名称..."
          autoComplete="off"
          className="flex-1 bg-transparent text-text text-sm outline-none placeholder:text-muted min-w-0"
        />
        {query && (
          <button
            onMouseDown={e => e.preventDefault()} // prevent blur before click
            onClick={handleClear}
            className="text-muted hover:text-text transition-colors shrink-0"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {/* Dropdown */}
      {open && results.length > 0 && (
        <div className="absolute top-full mt-1 w-full bg-surface border border-border rounded-lg shadow-2xl z-50 max-h-72 overflow-y-auto">
          {results.map((item, idx) => (
            <button
              key={`${item.market}-${item.code}`}
              onMouseDown={e => e.preventDefault()} // prevent input blur
              onClick={() => select(item)}
              onMouseEnter={() => setActiveIdx(idx)}
              className={`w-full flex items-center justify-between px-3 py-2.5 text-left transition-colors ${
                idx === activeIdx ? 'bg-accent/15' : 'hover:bg-border/60'
              }`}
            >
              <div className="min-w-0">
                <span className="text-text text-sm">{item.name}</span>
              </div>
              <div className="flex items-center gap-1.5 ml-2 shrink-0">
                <span className="text-muted text-xs font-mono">{item.code}</span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                  item.market === 'A'
                    ? 'bg-blue-500/20 text-blue-400'
                    : 'bg-purple-500/20 text-purple-400'
                }`}>
                  {item.market === 'A' ? 'A股' : '港股'}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* No results hint */}
      {open && results.length === 0 && !searching && query.trim() && (
        <div className="absolute top-full mt-1 w-full bg-surface border border-border rounded-lg shadow-2xl z-50 px-3 py-3 text-muted text-sm">
          未找到 "{query}" 相关股票
        </div>
      )}
    </div>
  )
}
