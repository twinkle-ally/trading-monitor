from fastapi import APIRouter, Query, HTTPException
from models import KLineResponse, KLineBar, StockSearchItem
from services.data_fetcher import fetch_kline, search_stocks, detect_market, get_stock_name
from services.indicators import calculate_indicators
from services.patterns import detect_patterns

router = APIRouter(prefix="/api/stocks", tags=["stocks"])


@router.get("/search", response_model=list[StockSearchItem])
def search(q: str = Query(..., min_length=1)):
    return search_stocks(q)


@router.get("/{code}/kline", response_model=KLineResponse)
def get_kline(
    code: str,
    period: str = Query("daily", regex="^(daily|weekly)$"),
    count: int = Query(120, ge=30, le=500),
    market: str = Query(None),
):
    if market is None:
        market = detect_market(code)
    try:
        df = fetch_kline(code, market, period, count)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"数据获取失败: {e}")

    if df.empty:
        raise HTTPException(status_code=404, detail="未找到该股票数据")

    indicators = calculate_indicators(df)
    patterns = detect_patterns(df)
    name = get_stock_name(code, market)

    bars = [
        KLineBar(
            date=row["date"],
            open=float(row["open"]),
            high=float(row["high"]),
            low=float(row["low"]),
            close=float(row["close"]),
            volume=float(row["volume"]),
            amount=float(row["amount"]) if row.get("amount") else None,
        )
        for _, row in df.iterrows()
    ]

    return KLineResponse(
        code=code,
        name=name,
        market=market,
        bars=bars,
        indicators=indicators,
        patterns=patterns,
    )
