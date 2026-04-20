from pydantic import BaseModel
from typing import Optional


class KLineBar(BaseModel):
    date: str
    open: float
    high: float
    low: float
    close: float
    volume: float
    amount: Optional[float] = None


class Indicators(BaseModel):
    ma5: Optional[float] = None
    ma10: Optional[float] = None
    ma20: Optional[float] = None
    ma60: Optional[float] = None
    macd: Optional[float] = None
    macd_signal: Optional[float] = None
    macd_hist: Optional[float] = None
    rsi14: Optional[float] = None
    bb_upper: Optional[float] = None
    bb_mid: Optional[float] = None
    bb_lower: Optional[float] = None
    vol_ma5: Optional[float] = None
    vol_ma20: Optional[float] = None


class PatternSignal(BaseModel):
    name: str
    name_cn: str
    direction: str   # "bullish" | "bearish" | "neutral"
    strength: int    # 1-3


class KLineResponse(BaseModel):
    code: str
    name: str
    market: str
    bars: list[KLineBar]
    indicators: Indicators
    patterns: list[PatternSignal]


class StockSearchItem(BaseModel):
    code: str
    name: str
    market: str


class WatchItemOut(BaseModel):
    code: str
    name: str
    market: str
