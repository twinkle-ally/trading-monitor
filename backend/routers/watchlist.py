from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from database import get_session, WatchItem
from models import WatchItemOut
from services.data_fetcher import detect_market, get_stock_name

router = APIRouter(prefix="/api/watchlist", tags=["watchlist"])


@router.get("", response_model=list[WatchItemOut])
def get_watchlist(session: Session = Depends(get_session)):
    items = session.exec(select(WatchItem)).all()
    return [WatchItemOut(code=item.code, name=item.name, market=item.market) for item in items]


@router.post("/{code}", response_model=WatchItemOut)
def add_to_watchlist(code: str, market: str = None, session: Session = Depends(get_session)):
    existing = session.exec(select(WatchItem).where(WatchItem.code == code)).first()
    if existing:
        return WatchItemOut(code=existing.code, name=existing.name, market=existing.market)

    if market is None:
        market = detect_market(code)
    name = get_stock_name(code, market)

    item = WatchItem(code=code, name=name, market=market)
    session.add(item)
    session.commit()
    session.refresh(item)
    return WatchItemOut(code=item.code, name=item.name, market=item.market)


@router.delete("/{code}")
def remove_from_watchlist(code: str, session: Session = Depends(get_session)):
    item = session.exec(select(WatchItem).where(WatchItem.code == code)).first()
    if not item:
        raise HTTPException(status_code=404, detail="股票不在自选列表中")
    session.delete(item)
    session.commit()
    return {"ok": True}
