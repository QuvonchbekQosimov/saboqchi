from fastapi import APIRouter
from fastapi.responses import JSONResponse

from ...application.access.service import DemoAccess
from ...application.ai_provider import AIProvider
from .access_router import access_router
from .errors import NO_CACHE
from .lesson_router import lesson_router
from .speech_router import speech_router


def api_router(access: DemoAccess, provider: AIProvider, live_model: str):
    router = APIRouter(prefix="/api")

    @router.get("/health")
    async def health():
        return JSONResponse({"status": "ok", "backend": "python"}, headers=NO_CACHE)

    router.include_router(access_router(access))
    router.include_router(lesson_router(access, provider, live_model))
    router.include_router(speech_router(access, provider))
    return router
