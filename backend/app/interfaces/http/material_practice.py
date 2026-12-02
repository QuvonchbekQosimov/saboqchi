"""Source-grounded practice and shared material."""
import re
from asyncio import Semaphore, TimeoutError, wait_for
from contextlib import closing
from datetime import datetime, timedelta, timezone
from sqlite3 import connect
from time import time
from uuid import uuid4

from starlette.concurrency import run_in_threadpool

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, ValidationError

from ...application.access.service import RateLimited
from ...application.ai_provider import ProviderError
from .account_router import ACCOUNT_COOKIE
from .errors import NO_CACHE, RequestError
from .requests import read_json

router = APIRouter()
practice_workers = Semaphore(4)
STOP = {"bu", "va", "bilan", "uchun", "nima", "qanday", "haqida", "degani", "nega", "shu", "qaysi", "asosida", "tushuntiring", "izohlang"}


class PracticeTurn(BaseModel):
    source: str = Field(min_length=10, max_length=24000)
    message: str = Field(min_length=1, max_length=1000)
    kind: str = Field(default="question", pattern=r"^(question|quiz|check)$")
    item: int = Field(default=0, ge=0, le=24000)
    use_ai: bool = False


def account_quota(account_id: str):
    local_zone = timezone(timedelta(hours=5))
    now = datetime.now(local_zone)
    boundary = datetime(now.year + (now.month == 12), now.month % 12 + 1, 1, tzinfo=local_zone)
    return f"practice:account:{account_id}:{now:%Y-%m}", max(1, int((boundary-now).total_seconds()) + 1)


async def permit(request: Request, route: str, per_address: int, overall: int, duration=60):
    store = request.app.state.request_store
    address = request.client.host if request.client else "unknown"
    windows = {f"public:{route}:{store.digest(address)}": per_address, f"public:{route}:all": overall}
    retry = await run_in_threadpool(store.retry_after, windows, duration)
    if retry is not None:
        raise RateLimited(retry)


def words(value: str):
    value = re.sub(r"[‘’ʻʼ]", "'", value.casefold())
    return {word for word in re.findall(r"[\w']+", value) if len(word) > 1 and word not in STOP}


def passages(value: str):
    lines = re.split(r"(?<=[.!?])\s+|\n+", value.strip())
    result = []
    for line in lines:
        line = " ".join(line.split())
        while len(line) > 440:
            split = line.rfind(" ", 0, 440)
            if split < 1:
                split = 440
            result.append(line[:split])
            line = line[split:].strip()
        if len(line) >= 10:
            result.append(line)
    return result


def reply(data: PracticeTurn):
    source = passages(data.source)
    if not source:
        raise RequestError("Mazmunli manba matnini kiriting.")
    if data.kind == "quiz":
        index = data.item % len(source)
        target = source[index]
        key = re.search(r"[\w‘’'-]{5,}", target)
        if not key:
            question = "Quyidagi parchani o‘z so‘zingiz bilan izohlang. " + target
        else:
            question = "Bo‘sh joyni manbaga asoslanib to‘ldiring. " + target[:key.start()] + "____" + target[key.end():]
        return {"message": question, "item": index}
    query = words(data.message)
    if data.kind == "check":
        if data.item >= len(source):
            raise RequestError("Mashq bandi topilmadi.")
        quote = source[data.item]
        key = re.search(r"[\w‘’'-]{5,}", quote)
        matched = bool(query & (words(key[0]) if key else words(quote)))
        return {"message": "Manbadagi ibora javobingizda bor." if matched else "Javobni manbadagi ibora bilan solishtiring.", "quotes": [quote], "correct": matched}
    ranked = sorted(enumerate(source), key=lambda pair: (-len(query & words(pair[1])), pair[0]))
    quotes = [quote for _, quote in ranked if query & words(quote)][:3]
    return {"message": "Savolga mos manba parchalari." if quotes else "Berilgan manbada savolga mos parcha topilmadi. Manbadagi kalit so‘z bilan savol bering.", "quotes": quotes}


@router.post("/laboratoriya/ozlashtirish")
async def material_practice(request: Request):
    await permit(request, "practice", 80, 360)
    invalid = "Manba yoki xabar formati noto‘g‘ri."
    body = await read_json(request, 180000, "Manba yoki xabar juda katta.", invalid)
    try:
        data = PracticeTurn.model_validate(body)
    except ValidationError as error:
        raise RequestError(invalid) from error
    local = reply(data)
    if not data.use_ai or data.kind != "question":
        return JSONResponse({**local, "mode": "local"}, headers=NO_CACHE)
    provider = request.app.state.practice_ai
    if not provider:
        return JSONResponse({**local, "mode": "fallback", "notice": "Gemini ulanishi sozlanmagan. Mahalliy qidiruv ishlatildi."}, headers=NO_CACHE)
    await permit(request, "practice-ai", 16, 60)
    account = await request.app.state.accounts.current(request.cookies.get(ACCOUNT_COOKIE, ""))
    if account and (not request.app.state.email_enabled or account.email_verified):
        key, window = account_quota(account.id)
        retry = await run_in_threadpool(request.app.state.request_store.retry_after, {key: 100}, window)
        if retry is not None:
            return JSONResponse({**local, "mode": "fallback", "notice": "Oylik 100 ta AI so‘rovi ishlatildi."}, headers=NO_CACHE)
    else:
        await permit(request, "practice-ai-guest", 5, 100, 86400)
    source = passages(data.source)
    try:
        async with practice_workers:
            answer = await wait_for(provider(source, data.message), 43)
    except (ProviderError, TimeoutError):
        return JSONResponse({**local, "mode": "fallback", "notice": "Gemini javobi hozir mavjud emas. Mahalliy qidiruv ishlatildi."}, headers=NO_CACHE)
    references = [source[i] for i in dict.fromkeys(answer.passages) if 0 <= i < len(source)]
    message = answer.answer if references else "Savolga javob berish uchun bu manbada yetarli ma’lumot topilmadi."
    return JSONResponse({"message": message, "quotes": references, "mode": "gemini"}, headers=NO_CACHE)


class SharedSource(BaseModel):
    source: str = Field(min_length=10, max_length=24000)


def store_source(database, source=None, source_id=None, owner=None):
    with closing(connect(database)) as db, db:
        db.execute("CREATE TABLE IF NOT EXISTS practice_sources (id TEXT PRIMARY KEY, source TEXT NOT NULL)")
        db.execute("""CREATE TABLE IF NOT EXISTS practice_share_details (
            id TEXT PRIMARY KEY, owner TEXT, created INTEGER NOT NULL, expires INTEGER)""")
        db.execute("CREATE INDEX IF NOT EXISTS practice_share_by_owner ON practice_share_details(owner, created DESC)")
        now = int(time())
        if source is not None:
            db.execute("BEGIN IMMEDIATE")
            if owner and not db.execute("SELECT 1 FROM accounts WHERE id=?", (owner,)).fetchone():
                raise RequestError("Bu hisob faol emas.", 401)
            key = uuid4().hex
            expires = None if owner else now + 7 * 86400
            db.execute("DELETE FROM practice_sources WHERE id IN (SELECT id FROM practice_share_details WHERE expires <= ?)", (now,))
            db.execute("DELETE FROM practice_share_details WHERE expires <= ?", (now,))
            db.execute("INSERT INTO practice_sources VALUES (?, ?)", (key, source))
            db.execute("INSERT INTO practice_share_details VALUES (?,?,?,?)", (key, owner, now, expires))
            return {"id": key, "expires":expires}
        db.execute("CREATE TABLE IF NOT EXISTS archived_lessons(id TEXT PRIMARY KEY)")
        row = db.execute("""SELECT source FROM practice_sources WHERE id = ?
                          AND id NOT IN (SELECT id FROM archived_lessons)
                          AND id NOT IN (SELECT id FROM practice_share_details WHERE expires <= ?)""", (source_id, now)).fetchone()
        if not row:
            raise RequestError("Manba havolasi topilmadi.", 404)
        return {"source": row[0]}


@router.post("/laboratoriya/manba")
async def publish_source(request: Request):
    await permit(request, "share-source", 12, 120)
    invalid = "Kamida 10 belgili manba kiriting."
    payload = await read_json(request, 160000, "Manba juda katta.", invalid)
    try:
        source = SharedSource.model_validate(payload).source.strip()
    except ValidationError as error:
        raise RequestError(invalid) from error
    if not passages(source):
        raise RequestError(invalid)
    account = await request.app.state.accounts.current(request.cookies.get(ACCOUNT_COOKIE, ""))
    result = await run_in_threadpool(store_source, request.app.state.practice_database, source, owner=account.id if account else None)
    return JSONResponse(result, headers=NO_CACHE)


@router.get("/laboratoriya/manba/{source_id}")
async def load_source(request: Request, source_id: str):
    if not re.fullmatch(r"[0-9a-f]{32}", source_id):
        raise RequestError("Manba havolasi topilmadi.", 404)
    result = await run_in_threadpool(store_source, request.app.state.practice_database, source_id=source_id)
    return JSONResponse(result, headers=NO_CACHE)
