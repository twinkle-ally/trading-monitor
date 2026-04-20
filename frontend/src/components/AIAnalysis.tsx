import { useState, useEffect, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import { Sparkles, Loader2, RefreshCw, Newspaper, Building2 } from 'lucide-react'
import { startAnalysis, startNewsAnalysis, startFundamentalAnalysis } from '../api/client'

interface Props {
  code: string
  market: string
  period: 'daily' | 'weekly'
}

type Tab = 'technical' | 'news' | 'fundamental'

function useStream(starter: () => EventSource) {
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const esRef = useRef<EventSource | null>(null)
  const starterRef = useRef(starter)
  starterRef.current = starter

  const start = () => {
    esRef.current?.close()
    esRef.current = null
    setContent('')
    setError('')
    setLoading(true)
    let cancelled = false
    const es = starterRef.current()
    esRef.current = es
    es.onmessage = (e) => {
      if (cancelled) return
      if (e.data === '[DONE]') { setLoading(false); es.close(); esRef.current = null; return }
      try {
        const obj = JSON.parse(e.data)
        if (obj.error) { setError(obj.error); setLoading(false); es.close(); esRef.current = null }
        else if (obj.text) setContent(prev => prev + obj.text)
      } catch { /* ignore */ }
    }
    es.onerror = () => {
      if (cancelled) return
      setError('连接中断，请重试')
      setLoading(false); es.close(); esRef.current = null
    }
    return () => { cancelled = true; es.close(); esRef.current = null }
  }

  const reset = () => {
    esRef.current?.close()
    esRef.current = null
    setContent('')
    setError('')
    setLoading(false)
  }

  return { content, loading, error, start, reset }
}

const mdComponents = {
  h3: ({ children }: { children?: React.ReactNode }) => (
    <h3 className="text-text font-semibold text-sm mt-4 mb-1.5 flex items-center gap-1.5">{children}</h3>
  ),
  p: ({ children }: { children?: React.ReactNode }) => (
    <p className="text-[#c9d1d9] text-sm leading-relaxed mb-2">{children}</p>
  ),
  ul: ({ children }: { children?: React.ReactNode }) => (
    <ul className="space-y-1 mb-2 pl-1">{children}</ul>
  ),
  li: ({ children }: { children?: React.ReactNode }) => (
    <li className="text-[#c9d1d9] text-sm flex gap-2 leading-relaxed">
      <span className="text-accent mt-0.5 shrink-0">›</span>
      <span>{children}</span>
    </li>
  ),
  strong: ({ children }: { children?: React.ReactNode }) => (
    <strong className="text-text font-semibold">{children}</strong>
  ),
  hr: () => <hr className="border-border my-3" />,
  em: ({ children }: { children?: React.ReactNode }) => (
    <em className="text-muted not-italic text-xs">{children}</em>
  ),
  table: ({ children }: { children?: React.ReactNode }) => (
    <table className="w-full text-sm border-collapse mb-2">{children}</table>
  ),
  th: ({ children }: { children?: React.ReactNode }) => (
    <th className="text-left text-muted text-xs font-medium border-b border-border pb-1 pr-3">{children}</th>
  ),
  td: ({ children }: { children?: React.ReactNode }) => (
    <td className="text-[#c9d1d9] text-sm py-1 pr-3 border-b border-border/30">{children}</td>
  ),
}

function StreamContent({ content, loading, error }: ReturnType<typeof useStream>) {
  return (
    <div className="p-4">
      {!content && !error && !loading && (
        <div className="flex items-center gap-2 text-muted text-sm py-4">
          <Loader2 size={14} className="animate-spin" />准备中...
        </div>
      )}
      {loading && !content && (
        <div className="flex items-center gap-2 text-muted text-sm">
          <Loader2 size={14} className="animate-spin" />正在分析...
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 text-down text-sm py-2">
          <span>⚠️</span>{error}
        </div>
      )}
      {content && (
        <ReactMarkdown components={mdComponents as never}>{content}</ReactMarkdown>
      )}
    </div>
  )
}

export default function AIAnalysis({ code, market, period }: Props) {
  const [tab, setTab] = useState<Tab>('technical')

  const technical = useStream(() => startAnalysis(code, market, period))
  const news = useStream(() => startNewsAnalysis(code, market))
  const fundamental = useStream(() => startFundamentalAnalysis(code, market))

  const active = tab === 'technical' ? technical : tab === 'news' ? news : fundamental

  // Auto-start technical analysis when stock or period changes; reset others
  useEffect(() => {
    setTab('technical')
    news.reset()
    fundamental.reset()
    const cleanup = technical.start()
    return cleanup
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, market, period])

  // Start analysis when switching to a tab that hasn't loaded yet
  const handleTabChange = (t: Tab) => {
    setTab(t)
    if (t === 'news' && !news.content && !news.loading) news.start()
    if (t === 'fundamental' && !fundamental.content && !fundamental.loading) fundamental.start()
  }

  const tabs: { key: Tab; label: string; icon: React.ReactNode; activeClass: string }[] = [
    {
      key: 'technical',
      label: '技术分析',
      icon: <Sparkles size={11} />,
      activeClass: 'bg-accent/20 text-accent border border-accent/30',
    },
    {
      key: 'news',
      label: '消息面',
      icon: <Newspaper size={11} />,
      activeClass: 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30',
    },
    {
      key: 'fundamental',
      label: '公司基本面',
      icon: <Building2 size={11} />,
      activeClass: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
    },
  ]

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border shrink-0">
        <div className="flex items-center gap-1">
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => handleTabChange(t.key)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-colors ${
                tab === t.key ? t.activeClass : 'text-muted hover:text-text'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
        <button
          onClick={active.start}
          disabled={active.loading}
          className="flex items-center gap-1.5 px-2.5 py-1 bg-surface border border-border hover:border-accent disabled:opacity-40 text-muted hover:text-text text-xs rounded transition-colors"
        >
          {active.loading
            ? <Loader2 size={11} className="animate-spin" />
            : <RefreshCw size={11} />}
          {active.loading ? '分析中' : '重新分析'}
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">
        {tab === 'technical' && <StreamContent {...technical} />}
        {tab === 'news' && <StreamContent {...news} />}
        {tab === 'fundamental' && <StreamContent {...fundamental} />}
      </div>
    </div>
  )
}
