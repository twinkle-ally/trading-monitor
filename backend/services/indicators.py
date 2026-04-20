"""Technical indicators calculated with pandas-ta."""
import pandas as pd
import pandas_ta as ta
from models import Indicators


def _safe_float(val) -> float | None:
    try:
        v = float(val)
        if pd.isna(v):
            return None
        return round(v, 4)
    except Exception:
        return None


def calculate_indicators(df: pd.DataFrame) -> Indicators:
    """
    df must have columns: open, high, low, close, volume
    Returns Indicators for the latest bar.
    """
    close = df["close"]
    volume = df["volume"]

    # Moving averages
    ma5 = ta.sma(close, length=5)
    ma10 = ta.sma(close, length=10)
    ma20 = ta.sma(close, length=20)
    ma60 = ta.sma(close, length=60)

    # MACD
    macd_df = ta.macd(close, fast=12, slow=26, signal=9)

    # RSI
    rsi = ta.rsi(close, length=14)

    # Bollinger Bands
    bb = ta.bbands(close, length=20, std=2)

    # Volume MA
    vol_ma5 = ta.sma(volume, length=5)
    vol_ma20 = ta.sma(volume, length=20)

    idx = -1  # last row

    macd_val = macd_signal = macd_hist = None
    if macd_df is not None and not macd_df.empty:
        cols = macd_df.columns.tolist()
        macd_val = _safe_float(macd_df.iloc[idx, 0])
        macd_hist = _safe_float(macd_df.iloc[idx, 1])
        macd_signal = _safe_float(macd_df.iloc[idx, 2])

    bb_upper = bb_mid = bb_lower = None
    if bb is not None and not bb.empty:
        bb_upper = _safe_float(bb.iloc[idx, 0])
        bb_mid = _safe_float(bb.iloc[idx, 1])
        bb_lower = _safe_float(bb.iloc[idx, 2])

    return Indicators(
        ma5=_safe_float(ma5.iloc[idx]) if ma5 is not None else None,
        ma10=_safe_float(ma10.iloc[idx]) if ma10 is not None else None,
        ma20=_safe_float(ma20.iloc[idx]) if ma20 is not None else None,
        ma60=_safe_float(ma60.iloc[idx]) if ma60 is not None else None,
        macd=macd_val,
        macd_signal=macd_signal,
        macd_hist=macd_hist,
        rsi14=_safe_float(rsi.iloc[idx]) if rsi is not None else None,
        bb_upper=bb_upper,
        bb_mid=bb_mid,
        bb_lower=bb_lower,
        vol_ma5=_safe_float(vol_ma5.iloc[idx]) if vol_ma5 is not None else None,
        vol_ma20=_safe_float(vol_ma20.iloc[idx]) if vol_ma20 is not None else None,
    )
