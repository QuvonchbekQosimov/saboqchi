from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from ...application.ai_provider import AIProvider
from ...application.lesson.contracts import LessonRequest
from ...application.lesson.service import process_lesson_turn
from .session_guard import authorize_ai
from .errors import NO_CACHE, RequestError
from .requests import read_json


def lesson_router(provider: AIProvider, live_model: str):
    router = APIRouter()

    @router.post("/lesson")
    async def lesson(request: Request):
        await authorize_ai(request, "lesson")
        invalid = "Xabar yoki doska ma’lumoti noto‘g‘ri."
        body = await read_json(request, 1_400_000, "Dars xabari yoki doska tasviri juda katta.", invalid)
        try:
            data = LessonRequest.model_validate(body)
        except ValidationError as error:
            raise RequestError(invalid) from error
        return JSONResponse(await process_lesson_turn(provider, data), headers=NO_CACHE)

    @router.post("/live")
    async def live(request: Request):
        await authorize_ai(request, "live")
        token = await provider.live_token()
        if not token:
            raise RequestError("Gemini Live ulanishi ochilmadi.", 502)
        return JSONResponse({"token": token, "model": live_model}, headers=NO_CACHE)

    return router
