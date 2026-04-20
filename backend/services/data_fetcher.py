"""
Resilient akshare data fetcher with multi-source fallback + circuit breaker.

Architecture:
- Each operation defines an ordered list of source functions.
- A CircuitBreaker tracks failures per source; if a source fails too many times
  it enters a cooldown period and is skipped automatically.
- Proxy is disabled at module level to avoid local VPN/Clash interference.
"""
import os
import time
import logging
from collections import defaultdict
from typing import Callable
import pandas as pd
import akshare as ak

# Disable any local proxy (Clash / V2Ray fake-ip) for all outbound requests
os.environ.setdefault("NO_PROXY", "*")
os.environ.setdefault("no_proxy", "*")
for _k in ("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy"):
    os.environ.pop(_k, None)

logger = logging.getLogger("data_fetcher")

# ── Circuit Breaker ────────────────────────────────────────────────────────────

class CircuitBreaker:
    """Per-source failure tracker with cooldown."""
    FAIL_THRESHOLD = 3       # failures before opening circuit
    COOLDOWN_SEC   = 300     # 5 minutes cooldown after threshold

    def __init__(self):
        self._failures:  dict[str, int]   = defaultdict(int)
        self._opened_at: dict[str, float] = {}

    def is_open(self, name: str) -> bool:
        opened = self._opened_at.get(name)
        if opened is None:
            return False
        if time.time() - opened > self.COOLDOWN_SEC:
            # Cooldown expired — reset and try again
            self._failures[name] = 0
            del self._opened_at[name]
            logger.info("Circuit reset for source '%s'", name)
            return False
        return True

    def record_success(self, name: str):
        self._failures[name] = 0
        self._opened_at.pop(name, None)

    def record_failure(self, name: str, error: Exception):
        self._failures[name] += 1
        count = self._failures[name]
        logger.warning("Source '%s' failed (%d/%d): %s", name, count, self.FAIL_THRESHOLD, error)
        if count >= self.FAIL_THRESHOLD:
            self._opened_at[name] = time.time()
            logger.error("Circuit OPENED for source '%s', cooling down %ds", name, self.COOLDOWN_SEC)

    def status(self) -> dict:
        return {
            name: "open" if self.is_open(name) else f"fails={self._failures.get(name, 0)}"
            for name in set(list(self._failures) + list(self._opened_at))
        }


_cb = CircuitBreaker()


def _try_sources(sources: list[tuple[str, Callable]], *args, **kwargs):
    """Try each (name, fn) in order, skipping open circuits. Raises if all fail."""
    last_err = None
    for name, fn in sources:
        if _cb.is_open(name):
            logger.debug("Skipping open circuit '%s'", name)
            continue
        try:
            result = fn(*args, **kwargs)
            _cb.record_success(name)
            return result
        except Exception as e:
            _cb.record_failure(name, e)
            last_err = e
    raise RuntimeError(f"All data sources failed. Last error: {last_err}")


# ── Code helpers ───────────────────────────────────────────────────────────────

def _a_sina_code(code: str) -> str:
    code = code.strip()
    if code.startswith(('6', '5')):   # Shanghai: stocks (6) + ETFs (5)
        return f'sh{code}'
    return f'sz{code}'               # Shenzhen: stocks (0,3) + ETFs (15,16,18)


def detect_market(code: str) -> str:
    """6-digit codes are A-share (stocks, ETFs, LOFs); 5-digit are HK."""
    return 'A' if len(code.strip()) == 6 else 'HK'


# ── Name cache ─────────────────────────────────────────────────────────────────

_a_name_cache: dict[str, str] = {}
_hk_name_cache: dict[str, str] = {}
_etf_name_cache: dict[str, str] = {}
_a_list_loaded = False
_etf_list_loaded = False


def _load_a_list():
    global _a_list_loaded
    if _a_list_loaded:
        return
    try:
        df = ak.stock_info_a_code_name()
        df.columns = ['code', 'name']
        for _, row in df.iterrows():
            _a_name_cache[str(row['code'])] = str(row['name'])
        _a_list_loaded = True
    except Exception as e:
        logger.warning("Failed to load A-share name list: %s", e)


def _load_etf_list():
    global _etf_list_loaded
    if _etf_list_loaded:
        return
    try:
        df = ak.fund_etf_spot_em()
        for _, row in df.iterrows():
            code = str(row['代码'])
            name = str(row['名称'])
            _etf_name_cache[code] = name
        _etf_list_loaded = True
    except Exception as e:
        logger.warning("Failed to load ETF list: %s", e)


def get_stock_name(code: str, market: str) -> str:
    if market == 'A':
        _load_a_list()
        name = _a_name_cache.get(code)
        if name:
            return name
        _load_etf_list()
        return _etf_name_cache.get(code, code)
    return _hk_name_cache.get(code, code)


# ── Search ─────────────────────────────────────────────────────────────────────

def search_stocks(q: str, limit: int = 20) -> list[dict]:
    results: list[dict] = []
    _load_a_list()
    _load_etf_list()

    # Search A-shares
    for code, name in _a_name_cache.items():
        if q in code or q in name:
            results.append({'code': code, 'name': name, 'market': 'A'})
        if len(results) >= limit:
            break

    # Search ETFs / LOFs
    if len(results) < limit:
        for code, name in _etf_name_cache.items():
            if code not in _a_name_cache and (q in code or q in name):
                results.append({'code': code, 'name': name, 'market': 'A'})
            if len(results) >= limit:
                break

    # Search HK stocks
    if len(results) < limit:
        try:
            df = ak.stock_hk_spot_em()
            mask = df['代码'].str.contains(q, na=False) | df['名称'].str.contains(q, na=False)
            for _, row in df[mask].head(limit - len(results)).iterrows():
                hk_code = str(row['代码'])
                hk_name = str(row['名称'])
                _hk_name_cache[hk_code] = hk_name
                results.append({'code': hk_code, 'name': hk_name, 'market': 'HK'})
        except Exception:
            pass

    return results[:limit]


# ── K-Line source functions ────────────────────────────────────────────────────

def _normalize(df: pd.DataFrame, period: str, count: int) -> pd.DataFrame:
    """Aggregate to weekly/monthly and return last `count` rows."""
    if period in ('weekly', 'monthly'):
        df['date'] = pd.to_datetime(df['date'])
        rule = 'W-FRI' if period == 'weekly' else 'ME'
        df = (
            df.set_index('date')
            .resample(rule)
            .agg({'open': 'first', 'high': 'max', 'low': 'min',
                  'close': 'last', 'volume': 'sum', 'amount': 'sum'})
            .dropna()
            .reset_index()
        )
    df['date'] = df['date'].astype(str).str[:10]
    return df.tail(count).reset_index(drop=True)


def _a_kline_sina(code: str, period: str, count: int) -> pd.DataFrame:
    df = ak.stock_zh_a_daily(symbol=_a_sina_code(code), adjust='qfq')
    df = df[['date', 'open', 'high', 'low', 'close', 'volume']].copy()
    df['amount'] = 0.0
    return _normalize(df, period, count)


def _a_kline_em(code: str, period: str, count: int) -> pd.DataFrame:
    period_map = {'daily': 'daily', 'weekly': 'weekly', 'monthly': 'monthly'}
    df = ak.stock_zh_a_hist(symbol=code, period=period_map[period], adjust='qfq')
    df = df.rename(columns={
        '日期': 'date', '开盘': 'open', '收盘': 'close',
        '最高': 'high', '最低': 'low', '成交量': 'volume', '成交额': 'amount',
    })
    df = df[['date', 'open', 'high', 'low', 'close', 'volume', 'amount']].copy()
    df['date'] = df['date'].astype(str)
    return df.tail(count).reset_index(drop=True)


def _hk_kline_sina(code: str, period: str, count: int) -> pd.DataFrame:
    df = ak.stock_hk_daily(symbol=code, adjust='qfq')
    if 'amount' not in df.columns:
        df['amount'] = 0.0
    df = df[['date', 'open', 'high', 'low', 'close', 'volume', 'amount']].copy()
    return _normalize(df, period, count)


def _hk_kline_em(code: str, period: str, count: int) -> pd.DataFrame:
    period_map = {'daily': 'daily', 'weekly': 'weekly', 'monthly': 'monthly'}
    df = ak.stock_hk_hist(symbol=code, period=period_map[period], adjust='qfq')
    df = df.rename(columns={
        '日期': 'date', '开盘': 'open', '收盘': 'close',
        '最高': 'high', '最低': 'low', '成交量': 'volume', '成交额': 'amount',
    })
    df = df[['date', 'open', 'high', 'low', 'close', 'volume', 'amount']].copy()
    df['date'] = df['date'].astype(str)
    return df.tail(count).reset_index(drop=True)


# ── Public fetch_kline (with cache + dedup lock) ──────────────────────────────

_kline_cache: dict[str, tuple[float, pd.DataFrame]] = {}  # key → (ts, full_df)
_kline_locks: dict[str, object] = {}
_KLINE_TTL = 300  # 5 minutes


def fetch_kline(code: str, market: str, period: str = 'daily', count: int = 120) -> pd.DataFrame:
    import threading
    cache_key = f"{code}:{market}:{period}"
    now = time.time()

    # Fast path: serve from cache
    cached = _kline_cache.get(cache_key)
    if cached and now - cached[0] < _KLINE_TTL:
        return cached[1].tail(count).reset_index(drop=True)

    # Dedup: only one thread fetches at a time per symbol
    if cache_key not in _kline_locks:
        _kline_locks[cache_key] = threading.Lock()
    lock = _kline_locks[cache_key]

    with lock:
        # Re-check after acquiring lock (another thread may have populated cache)
        cached = _kline_cache.get(cache_key)
        if cached and time.time() - cached[0] < _KLINE_TTL:
            return cached[1].tail(count).reset_index(drop=True)

        if market == 'A':
            sources = [
                ('a_sina', lambda: _a_kline_sina(code, period, count=9999)),
                ('a_em',   lambda: _a_kline_em(code, period, count=9999)),
            ]
        else:
            sources = [
                ('hk_sina', lambda: _hk_kline_sina(code, period, count=9999)),
                ('hk_em',   lambda: _hk_kline_em(code, period, count=9999)),
            ]
        full_df = _try_sources([(n, f) for n, f in sources])
        _kline_cache[cache_key] = (time.time(), full_df)

    return full_df.tail(count).reset_index(drop=True)


# ── Health check ───────────────────────────────────────────────────────────────

def circuit_status() -> dict:
    """Return current circuit breaker state and cache info."""
    return {
        "circuits": _cb.status(),
        "kline_cached": len(_kline_cache),
    }
