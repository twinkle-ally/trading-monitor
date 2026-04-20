from fastapi import APIRouter, Query
from fastapi.responses import StreamingResponse
from services.data_fetcher import fetch_kline, detect_market, get_stock_name
from services.indicators import calculate_indicators
from services.patterns import detect_patterns
from services.ai_analyzer import analyze_stock_stream, analyze_news_stream, analyze_fundamental_stream
from services.news_fetcher import fetch_stock_news
from services.fundamental_fetcher import fetch_fundamentals

router = APIRouter(prefix="/api/analysis", tags=["analysis"])


@router.get("/{code}")
async def analyze(
    code: str,
    market: str = Query(None),
    period: str = Query("daily", regex="^(daily|weekly)$"),
    count: int = Query(60, ge=30, le=200),
    mode: str = Query("standard"),
):
    if market is None:
        market = detect_market(code)

    df = fetch_kline(code, market, period, count)
    name = get_stock_name(code, market)
    indicators = calculate_indicators(df)
    patterns = detect_patterns(df)

    bars = [
        {
            "date": row["date"],
            "open": float(row["open"]),
            "high": float(row["high"]),
            "low": float(row["low"]),
            "close": float(row["close"]),
            "volume": float(row["volume"]),
        }
        for _, row in df.iterrows()
    ]

    return StreamingResponse(
        analyze_stock_stream(code, name, bars, indicators, patterns, mode=mode, period=period),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/{code}/news")
async def analyze_news(
    code: str,
    market: str = Query(None),
):
    if market is None:
        market = detect_market(code)
    name = get_stock_name(code, market)
    news_items = fetch_stock_news(code)

    return StreamingResponse(
        analyze_news_stream(code, name, news_items),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/{code}/fundamental")
async def analyze_fundamental(
    code: str,
    market: str = Query(None),
):
    if market is None:
        market = detect_market(code)
    name = get_stock_name(code, market)
    fundamentals = fetch_fundamentals(code, market)

    return StreamingResponse(
        analyze_fundamental_stream(code, name, fundamentals),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
