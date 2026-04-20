import type { PatternSignal } from '../types'

interface Props {
  patterns: PatternSignal[]
}

const strengthLabel = (s: number) => (s === 3 ? '强' : s === 2 ? '中' : '弱')

const directionStyle = (d: string) =>
  d === 'bullish' ? 'bg-green-900/50 text-up border border-up/30' :
  d === 'bearish' ? 'bg-red-900/50 text-down border border-down/30' :
  'bg-gray-800 text-muted border border-border'

export default function PatternPanel({ patterns }: Props) {
  return (
    <div className="p-3">
      <p className="text-muted text-xs font-medium mb-2 uppercase tracking-wide">K线形态</p>
      {patterns.length === 0 ? (
        <p className="text-muted text-xs py-4 text-center">暂无识别到的形态信号</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {patterns.map(p => (
            <div key={p.name} className={`rounded px-2 py-1 text-xs ${directionStyle(p.direction)}`}>
              <span className="font-medium">{p.name_cn}</span>
              <span className="ml-1 opacity-70">({strengthLabel(p.strength)})</span>
              <span className="ml-1 opacity-70">
                {p.direction === 'bullish' ? '↑' : p.direction === 'bearish' ? '↓' : '→'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
