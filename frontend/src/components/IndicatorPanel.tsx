import type { Indicators } from '../types'

interface Props {
  indicators: Indicators
}

function Row({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div className="flex justify-between items-center py-1 border-b border-border/50">
      <span className="text-muted text-xs">{label}</span>
      <span className="text-text text-xs font-mono">{value ?? '—'}</span>
    </div>
  )
}

export default function IndicatorPanel({ indicators: ind }: Props) {
  const rsi = ind.rsi14
  const rsiColor = rsi == null ? 'text-text' : rsi > 70 ? 'text-down' : rsi < 30 ? 'text-up' : 'text-text'

  const macdColor = ind.macd_hist == null ? 'text-text' : ind.macd_hist > 0 ? 'text-up' : 'text-down'

  return (
    <div className="p-3">
      <p className="text-muted text-xs font-medium mb-2 uppercase tracking-wide">技术指标</p>
      <div className="space-y-0.5">
        <Row label="MA5" value={ind.ma5} />
        <Row label="MA10" value={ind.ma10} />
        <Row label="MA20" value={ind.ma20} />
        <Row label="MA60" value={ind.ma60} />
        <div className="flex justify-between items-center py-1 border-b border-border/50">
          <span className="text-muted text-xs">RSI(14)</span>
          <span className={`text-xs font-mono ${rsiColor}`}>{ind.rsi14 ?? '—'}</span>
        </div>
        <div className="flex justify-between items-center py-1 border-b border-border/50">
          <span className="text-muted text-xs">MACD柱</span>
          <span className={`text-xs font-mono ${macdColor}`}>{ind.macd_hist ?? '—'}</span>
        </div>
        <Row label="DIF" value={ind.macd} />
        <Row label="DEA" value={ind.macd_signal} />
        <Row label="BB上轨" value={ind.bb_upper} />
        <Row label="BB中轨" value={ind.bb_mid} />
        <Row label="BB下轨" value={ind.bb_lower} />
        <Row label="量MA5" value={ind.vol_ma5 != null ? (ind.vol_ma5 / 10000).toFixed(1) + '万' : null} />
        <Row label="量MA20" value={ind.vol_ma20 != null ? (ind.vol_ma20 / 10000).toFixed(1) + '万' : null} />
      </div>
    </div>
  )
}
