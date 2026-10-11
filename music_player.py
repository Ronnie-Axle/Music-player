from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
import os

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool
from starlette.concurrency import run_in_threadpool

load_dotenv()
BASE_DIR = Path(__file__).resolve().parent

@asynccontextmanager
async def lifespan(app: FastAPI):
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise RuntimeError(
            "DATABASE_URL is missing. Add it to the Railway app service Variables "
            "and redeploy; reference your PostgreSQL service's DATABASE_URL."
        )

    pool = ConnectionPool(
        conninfo=database_url,
        min_size=1,
        max_size=5,
        open=False,
        kwargs={"row_factory": dict_row},
    )
    try:
        await run_in_threadpool(pool.open)
        await run_in_threadpool(pool.wait)
        await run_in_threadpool(initialize_database, pool)
        app.state.database_pool = pool
        yield
    finally:
        await run_in_threadpool(pool.close)


app = FastAPI(lifespan=lifespan)


class Trackout(BaseModel):
    id: str
    name: str
    artist_name: str
    audio: str
    image: str


class DownloadedTrack(Trackout):
    downloaded_at: datetime


def initialize_database(pool: ConnectionPool):
    with pool.connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS downloads (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    artist_name TEXT NOT NULL,
                    audio TEXT NOT NULL,
                    image TEXT NOT NULL,
                    downloaded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
                """
            )


def persist_download(pool: ConnectionPool, track: Trackout):
    with pool.connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO downloads (id, name, artist_name, audio, image)
                VALUES (%s, %s, %s, %s, %s)
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    artist_name = excluded.artist_name,
                    audio = excluded.audio,
                    image = excluded.image,
                    downloaded_at = CURRENT_TIMESTAMP
                RETURNING id, name, artist_name, audio, image, downloaded_at
                """,
                (track.id, track.name, track.artist_name, track.audio, track.image),
            )
            return cursor.fetchone()


def read_downloads(pool: ConnectionPool):
    with pool.connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT id, name, artist_name, audio, image, downloaded_at
                FROM downloads
                ORDER BY downloaded_at DESC, id DESC
                """
            )
            return cursor.fetchall()


JAMENDO_CLIENT_ID = "a9ac9d54"


@app.get("/api/search", response_model=list[Trackout])
async def get_songs(
    search: str = Query(min_length=1, max_length=100),
    limit: int = Query(default=10, ge=1, le=50),
):
    search = search.strip()
    if not search:
        raise HTTPException(status_code=422, detail="Search cannot be blank")

    url = "https://api.jamendo.com/v3.0/tracks"
    params = {
        "client_id": JAMENDO_CLIENT_ID,
        "format": "json",
        "limit": limit,
        "namesearch": search,
        "order": "popularity_total",
    }

    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.get(url, params=params)
            response.raise_for_status()
    except httpx.HTTPError as error:
        raise HTTPException(
            status_code=502,
            detail="Music search service is unavailable. Please try again.",
        ) from error

    results = response.json().get("results")
    if not isinstance(results, list):
        raise HTTPException(
            status_code=502,
            detail="Music search service returned an invalid response.",
        )
    return results


@app.post("/api/downloads", response_model=DownloadedTrack)
async def save_download(track: Trackout, request: Request):
    pool: ConnectionPool = request.app.state.database_pool
    saved_track = await run_in_threadpool(persist_download, pool, track)

    if saved_track is None:
        raise RuntimeError(f"Download was not saved for track {track.id}")
    return DownloadedTrack(**saved_track)


@app.get("/api/downloads", response_model=list[DownloadedTrack])
async def get_downloads(request: Request):
    pool: ConnectionPool = request.app.state.database_pool
    saved_tracks = await run_in_threadpool(read_downloads, pool)
    return [DownloadedTrack(**track) for track in saved_tracks]


app.mount("/static", StaticFiles(directory= BASE_DIR / "static"), name = "static")

@app.get("/{full_path:path}")
async def serve_spa(full_path: str):
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not found")
    if full_path.startswith("static/"):
        return FileResponse(BASE_DIR / "static" / full_path.split("/", 1)[1])
    return FileResponse(BASE_DIR / "static" / "landing_page.html")



if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    uvicorn.run("music_player:app", host="0.0.0.0", port=port)
