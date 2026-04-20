import os
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from dotenv import load_dotenv

load_dotenv()

# Disable any system proxy for akshare requests
os.environ['NO_PROXY'] = '*'
os.environ['no_proxy'] = '*'
os.environ.pop('HTTP_PROXY', None)
os.environ.pop('HTTPS_PROXY', None)
os.environ.pop('ALL_PROXY', None)

from database import create_db
from routers import stocks, watchlist, analysis


@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db()
    # Eagerly warm up the A-share name list so first search is instant
    import asyncio
    from services.data_fetcher import _load_a_list, _load_etf_list
    asyncio.get_event_loop().run_in_executor(None, _load_a_list)
    asyncio.get_event_loop().run_in_executor(None, _load_etf_list)
    yield


app = FastAPI(title="K线监控 API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(stocks.router)
app.include_router(watchlist.router)
app.include_router(analysis.router)


@app.get("/")
def root():
    return {"status": "ok", "message": "K线监控 API 运行中"}


@app.get("/health")
def health():
    from services.data_fetcher import circuit_status
    return {"status": "ok", **circuit_status()}


# --- Serve frontend static files in production ---
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend" / "dist"

if FRONTEND_DIR.is_dir():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIR / "assets"), name="assets")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        file = FRONTEND_DIR / full_path
        if file.is_file():
            return FileResponse(file)
        return FileResponse(FRONTEND_DIR / "index.html")
