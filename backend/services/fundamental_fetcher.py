"""Fetch company fundamental data via akshare."""
import logging
import akshare as ak

logger = logging.getLogger("fundamental_fetcher")


def fetch_fundamentals(code: str, market: str = 'A') -> dict:
    """Fetch company basic info and financial highlights for an A-share stock."""
    if market != 'A':
        return {'note': '公司面分析暂只支持A股'}

    result: dict = {}

    # Basic company info
    try:
        df = ak.stock_individual_info_em(symbol=code)
        for _, row in df.iterrows():
            result[str(row['item'])] = str(row['value'])
    except Exception as e:
        logger.warning("Failed to fetch company info for %s: %s", code, e)

    # Financial abstract (recent quarters)
    try:
        df = ak.stock_financial_abstract(symbol=code)
        recent = df.head(4).to_dict('records')
        # Stringify all values for safe JSON serialization
        result['financial_data'] = [
            {k: str(v) for k, v in rec.items()}
            for rec in recent
        ]
    except Exception as e:
        logger.warning("Failed to fetch financial data for %s: %s", code, e)

    return result
