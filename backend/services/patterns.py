"""K-line candlestick pattern recognition using pandas-ta CDL functions."""
import pandas as pd
import pandas_ta as ta
from models import PatternSignal

# (pandas_ta_func_name, display_name_cn, direction, strength)
PATTERNS = [
    ("cdl_hammer",        "锤子线",       "bullish",  2),
    ("cdl_invertedhammer","倒锤子线",      "bullish",  1),
    ("cdl_engulfing",     "吞没形态",      "neutral",  3),  # value >0=bullish <0=bearish
    ("cdl_doji_10_0.1",  "十字星",        "neutral",  1),
    ("cdl_morningstar",   "早晨之星",      "bullish",  3),
    ("cdl_eveningstar",   "黄昏之星",      "bearish",  3),
    ("cdl_3whitesoldiers","三白兵",        "bullish",  3),
    ("cdl_3blackcrows",   "三黑鸦",        "bearish",  3),
    ("cdl_shootingstar",  "射击之星",      "bearish",  2),
    ("cdl_hangingman",    "上吊线",        "bearish",  2),
]


def detect_patterns(df: pd.DataFrame) -> list[PatternSignal]:
    """Detect patterns in the last few bars. Returns signals for the latest bar."""
    results: list[PatternSignal] = []

    open_ = df["open"]
    high = df["high"]
    low = df["low"]
    close = df["close"]

    for func_name, name_cn, base_direction, strength in PATTERNS:
        try:
            # pandas_ta CDL functions
            method = getattr(ta, func_name.split("_10")[0] if "_10_" not in func_name else "cdl_doji", None)
            if method is None:
                continue

            if "_10_" in func_name:
                result = method(open_, high, low, close, length=10, factor=0.1)
            else:
                result = method(open_, high, low, close)

            if result is None or result.empty:
                continue

            val = result.iloc[-1]
            if pd.isna(val) or val == 0:
                continue

            direction = base_direction
            if base_direction == "neutral" and val != 0:
                direction = "bullish" if val > 0 else "bearish"

            results.append(PatternSignal(
                name=func_name.replace("cdl_", ""),
                name_cn=name_cn,
                direction=direction,
                strength=strength,
            ))
        except Exception:
            continue

    return results
