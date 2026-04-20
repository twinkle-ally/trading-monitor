import { Plus, Trash2, RefreshCw } from 'lucide-react'
import type { WatchItem } from '../types'

interface Props {
  items: WatchItem[]
  selected: string | null
  onSelect: (code: string, market: string) => void
  onRemove: (code: string) => void
  onAdd: () => void
  loading: boolean
}

export default function WatchList({ items, selected, onSelect, onRemove, onAdd, loading }: Props) {
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border">
        <span className="text-text text-sm font-medium">自选股</span>
        <div className="flex gap-1">
          {loading && <RefreshCw size={14} className="text-muted animate-spin" />}
          <button
            onClick={onAdd}
            className="text-accent hover:text-blue-300 transition-colors"
            title="添加自选股"
          >
            <Plus size={16} />
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        {items.length === 0 && (
          <div className="flex flex-col items-center justify-center h-32 text-muted text-sm">
            <p>暂无自选股</p>
            <p className="text-xs mt-1">点击 + 搜索添加</p>
          </div>
        )}
        {items.map(item => {
          const isSelected = item.code === selected
          return (
            <div
              key={item.code}
              onClick={() => onSelect(item.code, item.market)}
              className={`flex items-center justify-between px-3 py-2.5 cursor-pointer border-l-2 transition-colors ${
                isSelected ? 'bg-border border-accent' : 'border-transparent hover:bg-surface'
              }`}
            >
              <div className="min-w-0 flex-1">
                <p className="text-text text-sm truncate">{item.name}</p>
                <p className="text-muted text-xs">{item.code}</p>
              </div>
              <button
                onClick={e => { e.stopPropagation(); onRemove(item.code) }}
                className="ml-2 text-muted hover:text-down transition-opacity"
                title="移除"
              >
                <Trash2 size={13} />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
