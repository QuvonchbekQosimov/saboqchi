"""Public lessons and reader ratings on the landing page."""
from contextlib import closing
from sqlite3 import connect
from uuid import uuid4

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from .account_router import ACCOUNT_COOKIE, require_same_origin
from .errors import NO_CACHE, RequestError
from .requests import read_json

router = APIRouter()


def board_query(path, operation, account=None, payload=None):
    with closing(connect(path)) as db, db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS practice_sources(id TEXT PRIMARY KEY, source TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS published_lessons(
                id TEXT PRIMARY KEY, owner TEXT NOT NULL, author TEXT NOT NULL,
                title TEXT NOT NULL, description TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS archived_lessons(id TEXT PRIMARY KEY);
            CREATE TABLE IF NOT EXISTS lesson_ratings(
                lesson TEXT NOT NULL, reviewer TEXT NOT NULL, stars INTEGER NOT NULL,
                PRIMARY KEY(lesson, reviewer));
        """)
        if operation == "publish":
            key = uuid4().hex
            db.execute("INSERT INTO practice_sources VALUES (?,?)", (key, payload["source"]))
            db.execute("INSERT INTO published_lessons VALUES (?,?,?,?,?)",
                       (key, account.id, account.name, payload["title"], payload["description"]))
            return {"id": key}
        if operation in ("edit", "archive"):
            key, fields = payload
            owned = db.execute("SELECT 1 FROM published_lessons WHERE id=? AND owner=?", (key, account.id)).fetchone()
            if not owned:
                raise RequestError("E’lon topilmadi yoki tahrirlash huquqi yo‘q.", 404)
            if operation == "archive":
                db.execute("INSERT OR IGNORE INTO archived_lessons VALUES (?)", (key,))
            else:
                db.execute("UPDATE published_lessons SET title=?, description=? WHERE id=?",
                           (fields["title"], fields["description"], key))
                if fields.get("source"):
                    db.execute("UPDATE practice_sources SET source=? WHERE id=?", (fields["source"], key))
            return {"ok": True}
        if operation == "rate":
            key, stars = payload
            owner = db.execute("""SELECT owner FROM published_lessons WHERE id=?
                AND id NOT IN (SELECT id FROM archived_lessons)""", (key,)).fetchone()
            if not owner:
                raise RequestError("Dars topilmadi.", 404)
            if owner[0] == account.id:
                raise RequestError("O‘z darsingizga baho bera olmaysiz.", 403)
            db.execute("""INSERT INTO lesson_ratings VALUES(?,?,?)
                       ON CONFLICT(lesson,reviewer) DO UPDATE SET stars=excluded.stars""",
                       (key, account.id, stars))
            return {"ok": True}
        rows = db.execute("""SELECT l.id,l.title,l.description,l.author,count(r.stars),round(avg(r.stars),1),l.owner
            FROM published_lessons l LEFT JOIN lesson_ratings r ON r.lesson=l.id
            WHERE l.id NOT IN (SELECT id FROM archived_lessons)
            GROUP BY l.id ORDER BY l.rowid DESC LIMIT 13 OFFSET ?""", (payload * 12,))
        lessons = [dict(zip(("id","title","description","author","votes","rating"), row[:6]),
                        mine=account is not None and row[6] == account.id) for row in rows]
        return {"lessons": lessons[:12], "more": len(lessons) > 12}


async def member(request):
    require_same_origin(request)
    account = await request.app.state.accounts.current(request.cookies.get(ACCOUNT_COOKIE, ""))
    if not account:
        raise RequestError("Avval hisobingizga kiring.", 401)
    return account


@router.get("/elonlar")
async def listings(request: Request, page: int = 0):
    if not 0 <= page <= 100_000:
        raise RequestError("Sahifa raqami yaroqsiz.")
    account = await request.app.state.accounts.current(request.cookies.get(ACCOUNT_COOKIE, ""))
    return JSONResponse(await run_in_threadpool(board_query, request.app.state.practice_database, "list", account, page), headers=NO_CACHE)


async def announcement_fields(request: Request, updating=False):
    data = await read_json(request, 160000, "Material juda katta.", "Dars ma’lumotlarini tekshiring.")
    clean = {}
    for field, low, high in (("title", 1, 160), ("description", 1, 600), ("source", 10, 24000)):
        value = data.get(field) if isinstance(data, dict) else None
        if field == "source" and updating and value in (None, ""):
            continue
        if not isinstance(value, str) or not low <= len(value.strip()) <= high:
            raise RequestError("Dars nomi, tavsifi va kamida 10 belgili materialni kiriting.")
        clean[field] = value.strip()
    return clean


@router.post("/elonlar")
async def publish(request: Request):
    account = await member(request)
    clean = await announcement_fields(request)
    return JSONResponse(await run_in_threadpool(board_query, request.app.state.practice_database, "publish", account, clean), 201, NO_CACHE)


@router.patch("/elonlar/{lesson}")
async def edit_lesson(lesson: str, request: Request):
    account = await member(request)
    fields = await announcement_fields(request, updating=True)
    return JSONResponse(await run_in_threadpool(board_query, request.app.state.practice_database, "edit", account, (lesson, fields)), headers=NO_CACHE)


@router.delete("/elonlar/{lesson}")
async def archive_lesson(lesson: str, request: Request):
    account = await member(request)
    return JSONResponse(await run_in_threadpool(board_query, request.app.state.practice_database, "archive", account, (lesson, None)), headers=NO_CACHE)


@router.post("/elonlar/{lesson}/baho")
async def rate(lesson: str, request: Request):
    account = await member(request)
    data = await read_json(request, 1024, "So‘rov juda katta.", "Bahoni tanlang.")
    stars = data.get("stars") if isinstance(data, dict) else None
    if type(stars) is not int or not 1 <= stars <= 5:
        raise RequestError("1 dan 5 gacha baho tanlang.")
    return JSONResponse(await run_in_threadpool(board_query, request.app.state.practice_database, "rate", account, (lesson, stars)), headers=NO_CACHE)

