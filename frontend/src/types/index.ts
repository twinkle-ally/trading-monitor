export interface KLineBar {
  date: string
  open: number
  high: number
  low: number
  close: number
  volume: number
  amount?: number
}

export interface Indicators {
  ma5?: number
  ma10?: number
  ma20?: number
  ma60?: number
  macd?: number
  macd_signal?: number
  macd_hist?: number
  rsi14?: number
  bb_upper?: number
  bb_mid?: number
  bb_lower?: number
  vol_ma5?: number
  vol_ma20?: number
}

export interface PatternSignal {
  name: string
  name_cn: string
  direction: 'bullish' | 'bearish' | 'neutral'
  strength: 1 | 2 | 3
}

export interface KLineResponse {
  code: string
  name: string
  market: string
  bars: KLineBar[]
  indicators: Indicators
  patterns: PatternSignal[]
}

export interface WatchItem {
  code: string
  name: string
  market: string
}

export interface StockSearchItem {
  code: string
  name: string
  market: string
}
