import axios from 'axios'
import type { KLineResponse, WatchItem, StockSearchItem } from '../types'

const api = axios.create({ baseURL: '/api', timeout: 15000 })

export const searchStocks = (q: string): Promise<StockSearchItem[]> =>
  api.get('/stocks/search', { params: { q } }).then(r => r.data)

export const getKLine = (
  code: string,
  market: string,
  period = 'daily',
  count = 120,
): Promise<KLineResponse> =>
  api.get(`/stocks/${code}/kline`, { params: { market, period, count } }).then(r => r.data)

export const getWatchlist = (): Promise<WatchItem[]> =>
  api.get('/watchlist').then(r => r.data)

export const addToWatchlist = (code: string, market: string): Promise<WatchItem> =>
  api.post(`/watchlist/${code}`, null, { params: { market } }).then(r => r.data)

export const removeFromWatchlist = (code: string): Promise<void> =>
  api.delete(`/watchlist/${code}`).then(r => r.data)

export const startAnalysis = (
  code: string,
  market: string,
  period: 'daily' | 'weekly' = 'daily',
): EventSource =>
  new EventSource(`/api/analysis/${code}?market=${market}&period=${period}&mode=standard`)

export const startNewsAnalysis = (code: string, market: string): EventSource =>
  new EventSource(`/api/analysis/${code}/news?market=${market}`)

export const startFundamentalAnalysis = (code: string, market: string): EventSource =>
  new EventSource(`/api/analysis/${code}/fundamental?market=${market}`)
