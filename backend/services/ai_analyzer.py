"""Claude API analyzer - streams analysis as SSE."""
import os
import json
from typing import AsyncGenerator
import anthropic
from models import Indicators, PatternSignal

client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY", ""))


def _data_context(code: str, name: str, bars: list[dict], indicators: Indicators, patterns: list[PatternSignal], period: str = "daily") -> str:
    period_label = "日" if period == "daily" else "周"
    recent_bars = bars[-10:]
    bars_text = "\n".join(
        f"  {b['date']}: 开{b['open']} 高{b['high']} 低{b['low']} 收{b['close']} 量{b['volume']:.0f}"
        for b in recent_bars
    )
    pattern_text = (
        "、".join(f"{p.name_cn}({'看涨' if p.direction=='bullish' else '看跌' if p.direction=='bearish' else '中性'})"
                  for p in patterns)
        if patterns else "暂无明显形态"
    )
    ind = indicators
    return f"""股票：{name}（{code}） | 周期：{period_label}线

近10根{period_label}K线：
{bars_text}

技术指标：
- MA5={ind.ma5} MA10={ind.ma10} MA20={ind.ma20} MA60={ind.ma60}
- MACD: DIF={ind.macd} DEA={ind.macd_signal} 柱={ind.macd_hist}
- RSI(14)={ind.rsi14}
- 布林带：上={ind.bb_upper} 中={ind.bb_mid} 下={ind.bb_lower}

K线形态：{pattern_text}"""


def _build_standard_prompt(code: str, name: str, bars: list[dict], indicators: Indicators, patterns: list[PatternSignal], period: str = "daily") -> str:
    ctx = _data_context(code, name, bars, indicators, patterns, period)
    period_label = "日" if period == "daily" else "周"
    return f"""你是资深A股/港股技术分析师。请基于以下{period_label}线数据输出专业分析报告，使用 Markdown 格式，结构清晰。

{ctx}

## 输出格式要求

### 📊 趋势判断
用1-2句话判断当前{period_label}线趋势（上升/下降/震荡），列出关键依据（MA排列、MACD状态、RSI区间）。

### 🎯 关键价位
用表格或列表列出支撑位和压力位，精确到小数点后两位。

### 💡 交易建议
给出明确建议（买入 / 持有 / 减仓 / 观望），并给出操作区间和止损位。

### ⚠️ 风险提示
列出2-3条主要风险点。

---
*以上分析仅供参考，不构成投资建议，投资有风险，入市需谨慎。*
"""


def _build_xhs_prompt(code: str, name: str, bars: list[dict], indicators: Indicators, patterns: list[PatternSignal]) -> str:
    ctx = _data_context(code, name, bars, indicators, patterns)
    last_close = bars[-1]['close'] if bars else 0
    return f"""你是一位在小红书分享股票干货的博主，文风活泼专业、接地气，善用emoji。
请基于以下数据，写一篇小红书风格的股票分析帖子。

{ctx}

## 输出格式（严格遵守）

第一行：吸引眼球的标题，含1-2个emoji，点明股票名和核心观点

空一行

正文分4个板块，每个板块：
- 用emoji作为板块图标（如 📈 趋势 / 🎯 关键价 / 💰 操作 / ⚠️ 风险）
- 内容简短有力，每条不超过30字
- 用「」强调关键数字

结尾：
一句总结性口号（热血/理性均可）

空一行

#A股 #技术分析 #{name} #股票 #投资干货

注意：
- 全程中文，语气轻松但专业
- 不要用Markdown的##标题
- 用换行分隔每个要点
- 仅供参考，不构成投资建议
"""


async def analyze_news_stream(
    code: str,
    name: str,
    news_items: list[dict],
) -> AsyncGenerator[str, None]:
    if not news_items:
        prompt = f"""你是资深A股分析师。股票：{name}（{code}）暂时无法获取最新新闻数据，请简要说明通常需要关注的消息面因素，并给出注意事项。使用 Markdown 格式。"""
    else:
        news_text = "\n".join(
            f"- [{item['time']}] **{item['title']}**（{item['source']}）\n  {item['content']}"
            for item in news_items
        )
        prompt = f"""你是资深A股分析师，擅长消息面分析。请分析以下{name}（{code}）的最新新闻，判断消息面对股价的影响。

## 最新新闻（共{len(news_items)}条）
{news_text}

## 输出要求（Markdown格式）

### 📰 消息汇总
列出3-5条最重要的新闻，注明时间和来源。

### 📊 情绪判断
判断整体消息面情绪：**偏多** / **偏空** / **中性**，给出核心依据。

### 💡 关键事件分析
分析1-2个对股价可能产生重要影响的事件，说明短期和中期影响。

### ⚠️ 风险提示
列出消息面主要风险点。

---
*以上分析仅供参考，不构成投资建议，投资有风险，入市需谨慎。*"""

    try:
        with client.messages.stream(
            model="claude-sonnet-4-6",
            max_tokens=1000,
            messages=[{"role": "user", "content": prompt}],
        ) as stream:
            for text in stream.text_stream:
                yield f"data: {json.dumps({'text': text})}\n\n"
    except Exception as e:
        yield f"data: {json.dumps({'error': str(e)})}\n\n"
    finally:
        yield "data: [DONE]\n\n"


async def analyze_fundamental_stream(
    code: str,
    name: str,
    fundamentals: dict,
) -> AsyncGenerator[str, None]:
    if fundamentals.get('note'):
        prompt = f"""你是资深分析师。{fundamentals['note']}：{name}（{code}）。请给出通用的港股基本面分析框架和注意事项。使用 Markdown 格式。"""
    else:
        # Build context from fundamentals dict
        info_lines = []
        financial_data = fundamentals.pop('financial_data', [])
        for k, v in fundamentals.items():
            if v and v != 'nan':
                info_lines.append(f"- {k}：{v}")
        info_text = "\n".join(info_lines) if info_lines else "暂无基本信息"

        fin_text = "暂无财务数据"
        if financial_data:
            rows = []
            for rec in financial_data:
                row_parts = [f"{k}={v}" for k, v in rec.items() if v and v != 'nan']
                rows.append("  " + "  ".join(row_parts[:8]))  # limit columns
            fin_text = "\n".join(rows)

        prompt = f"""你是资深A股基本面分析师。请基于以下{name}（{code}）的公司基本信息和财务数据，给出专业的基本面分析报告。

## 公司基本信息
{info_text}

## 近期财务数据
{fin_text}

## 输出要求（Markdown格式）

### 🏢 公司概况
简要描述公司规模、行业地位，结合市值、PE、PB等估值指标评价当前估值水平。

### 📈 财务健康度
分析盈利能力（净利润、ROE、EPS趋势）、成长性，判断财务状况优劣。

### 💰 估值判断
综合PE、PB、行业对比，给出估值是否合理的判断（低估/合理/高估）。

### 💡 投资逻辑
结合基本面，给出1-2个核心投资逻辑或关注点。

### ⚠️ 风险提示
列出2-3条基本面主要风险。

---
*以上分析仅供参考，不构成投资建议，投资有风险，入市需谨慎。*"""

    try:
        with client.messages.stream(
            model="claude-sonnet-4-6",
            max_tokens=1200,
            messages=[{"role": "user", "content": prompt}],
        ) as stream:
            for text in stream.text_stream:
                yield f"data: {json.dumps({'text': text})}\n\n"
    except Exception as e:
        yield f"data: {json.dumps({'error': str(e)})}\n\n"
    finally:
        yield "data: [DONE]\n\n"


async def analyze_stock_stream(
    code: str,
    name: str,
    bars: list[dict],
    indicators: Indicators,
    patterns: list[PatternSignal],
    mode: str = "standard",
    period: str = "daily",
) -> AsyncGenerator[str, None]:
    if mode == "xhs":
        prompt = _build_xhs_prompt(code, name, bars, indicators, patterns)
        max_tokens = 800
    else:
        prompt = _build_standard_prompt(code, name, bars, indicators, patterns, period)
        max_tokens = 1200

    try:
        with client.messages.stream(
            model="claude-sonnet-4-6",
            max_tokens=max_tokens,
            messages=[{"role": "user", "content": prompt}],
        ) as stream:
            for text in stream.text_stream:
                yield f"data: {json.dumps({'text': text})}\n\n"
    except Exception as e:
        yield f"data: {json.dumps({'error': str(e)})}\n\n"
    finally:
        yield "data: [DONE]\n\n"
