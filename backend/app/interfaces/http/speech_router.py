from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, Response
from pydantic import ValidationError

from ...application.access.service import DemoAccess
from ...application.ai_provider import AIProvider
from ...application.lesson.contracts import SpeechRequest
from .access_router import demo_token
from .errors import NO_CACHE, RequestError
from .requests import read_audio, read_json


def speech_router(access: DemoAccess, provider: AIProvider):
    router = APIRouter()

    @router.post("/transcribe")
    async def transcribe(request: Request):
        await access.authorize(demo_token(request), "transcribe")
        audio, mime = await read_audio(request)
        text = await provider.transcribe(audio, mime)
        if not text:
            raise RequestError("Ovozdan so‘z aniqlanmadi. Qayta yozing yoki matn kiriting.", 422)
        return JSONResponse({"text": text}, headers=NO_CACHE)

    @router.post("/speech")
    async def speech(request: Request):
        await access.authorize(demo_token(request), "speech")
        invalid = "O‘qish uchun matn topilmadi."
        body = await read_json(request, 22_000, "Ovoz chiqarish uchun matn juda uzun.", invalid)
        try:
            data = SpeechRequest.model_validate(body)
        except ValidationError as error:
            raise RequestError(invalid) from error
        audio = await provider.speak(data.text)
        if not audio:
            raise RequestError("Ovoz yaratilmadi.", 502)
        return Response(audio[0], media_type=audio[1], headers=NO_CACHE)

    return router
