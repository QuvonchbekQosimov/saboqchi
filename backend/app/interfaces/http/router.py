from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from ...application.access.service import DemoAccess
from ...application.ai_provider import AIProvider
from .access_router import access_router
from .errors import NO_CACHE
from .lesson_router import lesson_router
from .lesson_board import router as board_router
from .material_practice import router as material_practice_router
from .speech_router import speech_router
from .session_guard import require_account


def api_router(access: DemoAccess, provider: AIProvider, live_model: str):
    router = APIRouter(prefix="/api")

    @router.get("/health")
    async def health():
        return JSONResponse({"status": "ok", "backend": "python"}, headers=NO_CACHE)

    router.include_router(board_router)
    router.include_router(material_practice_router, dependencies=[Depends(require_account)])
    router.include_router(access_router(access), dependencies=[Depends(require_account)])
    router.include_router(lesson_router(provider, live_model))
    router.include_router(speech_router(provider))
    return router
