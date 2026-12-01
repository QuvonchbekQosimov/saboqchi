import json

from fastapi import Request
from starlette.datastructures import UploadFile
from starlette.requests import ClientDisconnect

from .errors import RequestError

AUDIO_TYPES = {"audio/webm", "audio/ogg", "audio/mp4", "audio/wav", "audio/mpeg"}


async def bounded_body(request: Request, content_type: str, max_bytes: int, large_message: str):
    media_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    if media_type != content_type:
        raise RequestError("So‘rov formati mos emas.", 415)
    declared = request.headers.get("content-length", "")
    if declared.isascii() and declared.isdecimal() and (len(declared) > 12 or int(declared) > max_bytes):
        raise RequestError(large_message, 413)
    payload = bytearray()
    try:
        async for chunk in request.stream():
            if len(payload) + len(chunk) > max_bytes:
                raise RequestError(large_message, 413)
            payload.extend(chunk)
    except ClientDisconnect as error:
        raise RequestError("So‘rovni o‘qib bo‘lmadi.") from error
    if not payload:
        raise RequestError("So‘rov bo‘sh.")
    return bytes(payload)


async def read_json(request: Request, max_bytes: int, large_message: str, invalid_message: str):
    payload = await bounded_body(request, "application/json", max_bytes, large_message)
    try:
        return json.loads(payload)
    except (ValueError, RecursionError) as error:
        raise RequestError(invalid_message) from error


async def read_audio(request: Request):
    payload = await bounded_body(request, "multipart/form-data", 4_100_000, "Ovozli xabar juda katta.")

    async def receive():
        return {"type": "http.request", "body": payload, "more_body": False}

    buffered = Request(request.scope, receive=receive)
    try:
        async with buffered.form(max_files=1, max_fields=1) as form:
            file = form.get("audio")
            mime = (file.content_type or "").split(";", 1)[0] if isinstance(file, UploadFile) else ""
            if isinstance(file, UploadFile) and mime in AUDIO_TYPES:
                audio = await file.read(4_000_001)
                if audio and len(audio) <= 4_000_000:
                    return audio, mime
    except Exception as error:
        raise RequestError("O‘qiladigan qisqa audio xabar yuboring.") from error
    raise RequestError("O‘qiladigan qisqa audio xabar yuboring.")
