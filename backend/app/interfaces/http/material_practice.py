"""Offline, source-grounded practice turns."""
import re
from contextlib import closing
from sqlite3 import connect
from uuid import uuid4

from starlette.concurrency import run_in_threadpool

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, ValidationError

from .errors import NO_CACHE, RequestError
from .requests import read_json

router = APIRouter()
STOP = {"bu", "va", "bilan", "uchun", "nima", "qanday", "haqida", "degani", "nega", "shu", "qaysi", "asosida", "tushuntiring", "izohlang"}


class PracticeTurn(BaseModel):
    source: str = Field(min_length=10, max_length=24000)
    message: str = Field(min_length=1, max_length=1000)
    kind: str = Field(default="question", pattern=r"^(question|quiz|check)$")
    item: int = Field(default=0, ge=0, le=24000)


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
        return {"message": "Manbadagi ibora javobingizda bor." if matched else "Javobni manbadagi ibora bilan solishtiring.", "quotes": [quote]}
    ranked = sorted(enumerate(source), key=lambda pair: (-len(query & words(pair[1])), pair[0]))
    quotes = [quote for _, quote in ranked if query & words(quote)][:3]
    return {"message": "Savolga mos manba parchalari." if quotes else "Berilgan manbada savolga mos parcha topilmadi. Manbadagi kalit so‘z bilan savol bering.", "quotes": quotes}


@router.post("/laboratoriya/ozlashtirish")
async def material_practice(request: Request):
    invalid = "Manba yoki xabar formati noto‘g‘ri."
    body = await read_json(request, 180000, "Manba yoki xabar juda katta.", invalid)
    try:
        data = PracticeTurn.model_validate(body)
    except ValidationError as error:
        raise RequestError(invalid) from error
    return JSONResponse(reply(data), headers=NO_CACHE)


class SharedSource(BaseModel):
    source: str = Field(min_length=10, max_length=24000)


def store_source(database, source=None, source_id=None):
    with closing(connect(database)) as db, db:
        db.execute("CREATE TABLE IF NOT EXISTS practice_sources (id TEXT PRIMARY KEY, source TEXT NOT NULL)")
        if source is not None:
            key = uuid4().hex
            db.execute("INSERT INTO practice_sources VALUES (?, ?)", (key, source))
            return {"id": key}
        db.execute("CREATE TABLE IF NOT EXISTS archived_lessons(id TEXT PRIMARY KEY)")
        row = db.execute("""SELECT source FROM practice_sources WHERE id = ?
                          AND id NOT IN (SELECT id FROM archived_lessons)""", (source_id,)).fetchone()
        if not row:
            raise RequestError("Manba havolasi topilmadi.", 404)
        return {"source": row[0]}


@router.post("/laboratoriya/manba")
async def publish_source(request: Request):
    invalid = "Kamida 10 belgili manba kiriting."
    payload = await read_json(request, 160000, "Manba juda katta.", invalid)
    try:
        source = SharedSource.model_validate(payload).source.strip()
    except ValidationError as error:
        raise RequestError(invalid) from error
    if not passages(source):
        raise RequestError(invalid)
    result = await run_in_threadpool(store_source, request.app.state.practice_database, source)
    return JSONResponse(result, headers=NO_CACHE)


@router.get("/laboratoriya/manba/{source_id}")
async def load_source(request: Request, source_id: str):
    if not re.fullmatch(r"[0-9a-f]{32}", source_id):
        raise RequestError("Manba havolasi topilmadi.", 404)
    result = await run_in_threadpool(store_source, request.app.state.practice_database, source_id=source_id)
    return JSONResponse(result, headers=NO_CACHE)
