import { useState, useEffect, useCallback, useRef } from 'react'
import { RefreshCw, Plus, X } from 'lucide-react'
import KLineChart from './components/KLineChart'
import StockSearch from './components/StockSearch'
import WatchList from './components/WatchList'
import IndicatorPanel from './components/IndicatorPanel'
import PatternPanel from './components/PatternPanel'
import AIAnalysis from './components/AIAnalysis'
import {
  getKLine, getWatchlist, addToWatchlist, removeFromWatchlist,
} from './api/client'
import type { KLineResponse, WatchItem, StockSearchItem } from './types'
import './index.css'

export default function App() {
  const [watchlist, setWatchlist] = useState<WatchItem[]>([])
  const [selected, setSelected] = useState<{ code: string; market: string } | null>(null)
  const [klineData, setKlineData] = useState<KLineResponse | null>(null)
  const [klineError, setKlineError] = useState('')
  const [loading, setLoading] = useState(false)
  const [watchLoading, setWatchLoading] = useState(false)
  const [period, setPeriod] = useState<'daily' | 'weekly'>('daily')

  // Draggable bottom panel
  const [panelHeight, setPanelHeight] = useState(300)
  const dragRef = useRef(false)
  const dragStartY = useRef(0)
  const dragStartH = useRef(300)

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragRef.current) return
      const dy = dragStartY.current - e.clientY
      const next = Math.max(160, Math.min(window.innerHeight * 0.85, dragStartH.current + dy))
      setPanelHeight(next)
    }
    const onUp = () => { dragRef.current = false }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp) }
  }, [])

  const [showSearch, setShowSearch] = useState(false)

  const loadWatchlist = useCallback(async () => {
    setWatchLoading(true)
    try {
      const data = await getWatchlist()
      setWatchlist(data)
    } finally {
      setWatchLoading(false)
    }
  }, [])

  useEffect(() => { loadWatchlist() }, [loadWatchlist])

  const loadKLine = useCallback(async () => {
    if (!selected) return
    setLoading(true)
    setKlineError('')
    try {
      const data = await getKLine(selected.code, selected.market, period, 240)
      setKlineData(data)
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : '数据获取失败'
      setKlineError(msg)
    } finally {
      setLoading(false)
    }
  }, [selected, period])

  useEffect(() => { loadKLine() }, [loadKLine])

  const handleSelectStock = (code: string, market: string) => {
    setSelected({ code, market })
    setKlineData(null)
    setKlineError('')
  }

  const handleSearchSelect = async (item: StockSearchItem) => {
    setShowSearch(false)
    try {
      await addToWatchlist(item.code, item.market)
      await loadWatchlist()
      handleSelectStock(item.code, item.market)
    } catch (e) {
      console.error(e)
    }
  }

  const handleRemove = async (code: string) => {
    await removeFromWatchlist(code)
    await loadWatchlist()
    if (selected?.code === code) {
      setSelected(null)
      setKlineData(null)
    }
  }

  const lastBar = klineData?.bars.at(-1)
  const prevBar = klineData?.bars.at(-2)
  const changeAmt = lastBar && prevBar ? lastBar.close - prevBar.close : 0
  const changePct = prevBar && prevBar.close > 0 ? (changeAmt / prevBar.close) * 100 : 0
  const isUp = changeAmt >= 0

  return (
    <div className="flex flex-col h-screen bg-bg text-text">
      {/* Navbar */}
      <header className="flex items-center gap-4 px-4 py-2 border-b border-border bg-surface shrink-0">
        <span className="text-accent font-bold text-lg tracking-tight">技术分析</span>

        <div className="flex items-center gap-2">
          {showSearch ? (
            <>
              <StockSearch onSelect={handleSearchSelect} />
              <button onClick={() => setShowSearch(false)} className="text-muted hover:text-text">
                <X size={16} />
              </button>
            </>
          ) : (
            <button
              onClick={() => setShowSearch(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-surface border border-border hover:border-accent rounded-lg text-sm text-muted hover:text-text transition-colors"
            >
              <Plus size={14} />
              添加股票
            </button>
          )}
        </div>

        <div className="ml-auto flex items-center gap-3">
          {selected && klineData && (
            <div className="flex items-center gap-2">
              <span className="text-text font-medium">{klineData.name}</span>
              <span className="text-muted text-sm">{klineData.code}</span>
              {lastBar && (
                <>
                  <span className={`text-lg font-bold ${isUp ? 'text-up' : 'text-down'}`}>
                    {lastBar.close.toFixed(2)}
                  </span>
                  <span className={`text-sm ${isUp ? 'text-up' : 'text-down'}`}>
                    {isUp ? '+' : ''}{changeAmt.toFixed(2)} ({isUp ? '+' : ''}{changePct.toFixed(2)}%)
                  </span>
                </>
              )}
            </div>
          )}
          <div className="flex gap-1">
            {(['daily', 'weekly'] as const).map(p => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-2 py-0.5 text-xs rounded ${period === p ? 'bg-accent text-white' : 'text-muted hover:text-text'}`}
              >
                {p === 'daily' ? '日' : '周'}
              </button>
            ))}
          </div>
          <button
            onClick={loadKLine}
            disabled={loading || !selected}
            className="text-muted hover:text-text disabled:opacity-40"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </header>

      {/* Main layout */}
      <div className="flex flex-1 min-h-0">
        {/* Sidebar */}
        <aside className="w-44 shrink-0 border-r border-border bg-surface flex flex-col">
          <WatchList
            items={watchlist}
            selected={selected?.code ?? null}
            onSelect={handleSelectStock}
            onRemove={handleRemove}
            onAdd={() => setShowSearch(true)}
            loading={watchLoading}
          />
        </aside>

        {/* Content */}
        <div className="flex flex-1 min-w-0 flex-col">
          {/* K-line chart area */}
          <div className="flex-1 min-h-0 relative">
            {!selected ? (
              <div className="flex flex-col items-center justify-center h-full text-muted">
                <p className="text-lg">请选择或添加股票</p>
                <p className="text-sm mt-1">从左侧自选股列表点击，或点击"添加股票"搜索</p>
              </div>
            ) : loading && !klineData ? (
              <div className="flex items-center justify-center h-full text-muted">
                <RefreshCw size={24} className="animate-spin mr-2" />
                加载中...
              </div>
            ) : klineError ? (
              <div className="flex flex-col items-center justify-center h-full text-muted gap-2">
                <p className="text-down text-sm">数据获取失败：{klineError}</p>
                <button onClick={loadKLine} className="text-accent text-sm hover:underline">重试</button>
              </div>
            ) : klineData ? (
              <KLineChart
                bars={klineData.bars}
                indicators={klineData.indicators}
              />
            ) : null}
          </div>

          {/* Bottom panels */}
          {klineData && (
            <div style={{ height: panelHeight }} className="shrink-0 border-t border-border flex flex-col min-h-0">
              {/* Drag handle */}
              <div
                onMouseDown={(e) => {
                  dragRef.current = true
                  dragStartY.current = e.clientY
                  dragStartH.current = panelHeight
                }}
                className="h-1.5 shrink-0 cursor-ns-resize bg-border/50 hover:bg-accent/60 transition-colors"
                title="拖拽调整高度"
              />
              <div className="flex flex-1 min-h-0">
                {/* Indicators */}
                <div className="w-52 shrink-0 border-r border-border overflow-y-auto bg-surface">
                  <IndicatorPanel indicators={klineData.indicators} />
                </div>
                {/* Patterns */}
                <div className="w-52 shrink-0 border-r border-border overflow-y-auto bg-surface">
                  <PatternPanel patterns={klineData.patterns} />
                </div>
                {/* Analysis panel */}
                <div className="flex-1 overflow-hidden bg-surface">
                  <AIAnalysis
                    code={klineData.code}
                    market={klineData.market}
                    period={period}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
