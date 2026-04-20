"""Fetch stock news from East Money via akshare."""
import logging
import akshare as ak

logger = logging.getLogger("news_fetcher")


def fetch_stock_news(code: str, limit: int = 15) -> list[dict]:
    """Fetch latest news for an A-share stock. Returns empty list on failure."""
    try:
        df = ak.stock_news_em(symbol=code)
        news = []
        for _, row in df.head(limit).iterrows():
            news.append({
                'title': str(row.get('新闻标题', '')),
                'content': str(row.get('新闻内容', ''))[:300],
                'time': str(row.get('发布时间', '')),
                'source': str(row.get('文章来源', '')),
            })
        return news
    except Exception as e:
        logger.warning("Failed to fetch news for %s: %s", code, e)
        return []
