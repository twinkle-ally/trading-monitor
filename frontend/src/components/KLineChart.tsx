import ReactECharts from 'echarts-for-react'
import type { KLineBar, Indicators } from '../types'

interface Props {
  bars: KLineBar[]
  indicators: Indicators
}

export default function KLineChart({ bars, indicators: _indicators }: Props) {
  const dates = bars.map(b => b.date)
  const ohlc = bars.map(b => [b.open, b.close, b.low, b.high])
  const volumes = bars.map(b => b.volume)
  const closes = bars.map(b => b.close)

  const ma = (arr: number[], len: number) =>
    arr.map((_, i) => {
      if (i < len - 1) return null
      const slice = arr.slice(i - len + 1, i + 1)
      return +(slice.reduce((a, b) => a + b, 0) / len).toFixed(3)
    })


  const option = {
    backgroundColor: '#0d1117',
    animation: false,
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
      backgroundColor: '#161b22',
      borderColor: '#30363d',
      textStyle: { color: '#e6edf3', fontSize: 12 },
    },
    legend: {
      top: 4,
      left: 'center',
      textStyle: { color: '#8b949e' },
      data: ['K线', 'MA5', 'MA10', 'MA20', 'MA60'],
    },
    axisPointer: { link: [{ xAxisIndex: 'all' }] },
    grid: [
      { left: 60, right: 20, top: 40, bottom: '42%' },
      { left: 60, right: 20, top: '62%', bottom: '22%' },
      { left: 60, right: 20, top: '82%', bottom: 30 },
    ],
    xAxis: [
      { type: 'category', data: dates, gridIndex: 0, axisLabel: { color: '#8b949e' }, axisLine: { lineStyle: { color: '#30363d' } }, splitLine: { lineStyle: { color: '#1c2129' } } },
      { type: 'category', data: dates, gridIndex: 1, axisLabel: { show: false }, axisLine: { lineStyle: { color: '#30363d' } } },
      { type: 'category', data: dates, gridIndex: 2, axisLabel: { color: '#8b949e', fontSize: 10 }, axisLine: { lineStyle: { color: '#30363d' } } },
    ],
    yAxis: [
      { scale: true, gridIndex: 0, axisLabel: { color: '#8b949e' }, splitLine: { lineStyle: { color: '#1c2129' } } },
      { scale: true, gridIndex: 1, axisLabel: { color: '#8b949e', fontSize: 10 }, splitLine: { lineStyle: { color: '#1c2129' } } },
      { scale: true, gridIndex: 2, axisLabel: { color: '#8b949e', fontSize: 10 }, splitLine: { lineStyle: { color: '#1c2129' } } },
    ],
    dataZoom: [
      { type: 'inside', xAxisIndex: [0, 1, 2], start: 60, end: 100 },
      { show: true, xAxisIndex: [0, 1, 2], type: 'slider', bottom: 2, height: 18, borderColor: '#30363d', fillerColor: 'rgba(56,139,253,0.1)', handleStyle: { color: '#388bfd' }, textStyle: { color: '#8b949e' } },
    ],
    series: [
      {
        name: 'K线',
        type: 'candlestick',
        xAxisIndex: 0,
        yAxisIndex: 0,
        data: ohlc,
        itemStyle: {
          color: '#26a641',
          color0: '#da3633',
          borderColor: '#26a641',
          borderColor0: '#da3633',
        },
      },
      { name: 'MA5', type: 'line', xAxisIndex: 0, yAxisIndex: 0, data: ma(closes, 5), smooth: false, lineStyle: { width: 1, color: '#e3b341' }, symbol: 'none', z: 3 },
      { name: 'MA10', type: 'line', xAxisIndex: 0, yAxisIndex: 0, data: ma(closes, 10), smooth: false, lineStyle: { width: 1, color: '#388bfd' }, symbol: 'none', z: 3 },
      { name: 'MA20', type: 'line', xAxisIndex: 0, yAxisIndex: 0, data: ma(closes, 20), smooth: false, lineStyle: { width: 1, color: '#a371f7' }, symbol: 'none', z: 3 },
      { name: 'MA60', type: 'line', xAxisIndex: 0, yAxisIndex: 0, data: ma(closes, 60), smooth: false, lineStyle: { width: 1, color: '#f78166' }, symbol: 'none', z: 3 },
      {
        name: '成交量',
        type: 'bar',
        xAxisIndex: 1,
        yAxisIndex: 1,
        data: volumes.map((v, i) => ({
          value: v,
          itemStyle: { color: bars[i].close >= bars[i].open ? '#26a641' : '#da3633' },
        })),
      },
      {
        name: 'MACD柱',
        type: 'bar',
        xAxisIndex: 2,
        yAxisIndex: 2,
        data: bars.map((_b, i) => {
          if (i < 26) return null
          return null
        }),
        itemStyle: { color: '#388bfd' },
      },
    ],
  }

  return (
    <div className="w-full h-full">
      <ReactECharts
        option={option}
        style={{ height: '100%', width: '100%' }}
        opts={{ renderer: 'canvas' }}
      />
    </div>
  )
}
