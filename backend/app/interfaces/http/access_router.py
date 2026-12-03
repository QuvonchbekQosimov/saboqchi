from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from ...application.access.service import DemoAccess
from ...domain.access import SESSION_SECONDS
from .errors import NO_CACHE
from .requests import read_json

DEMO_COOKIE = "saboqchi_demo"


def demo_token(request: Request):
    return request.cookies.get(DEMO_COOKIE, "")


def access_router(access: DemoAccess):
    router = APIRouter()

    @router.get("/access")
    async def get_access(request: Request):
        return JSONResponse(
            {"enabled": request.app.state.ai_configured, "configured": request.app.state.ai_configured},
            headers=NO_CACHE,
        )

    @router.post("/access")
    async def login(request: Request):
        await access.check_login()
        body = await read_json(request, 4096, "Kirish so‘rovi juda katta.", "Kirish kodi mos kelmadi.")
        code = body.get("code") if isinstance(body, dict) else None
        token = await access.login(code, demo_token(request))
        response = JSONResponse({"enabled": True}, headers=NO_CACHE)
        response.set_cookie(DEMO_COOKIE, token, max_age=SESSION_SECONDS, httponly=True,
                            samesite="strict", secure=request.url.scheme == "https")
        return response

    @router.delete("/access")
    async def logout(request: Request):
        await access.logout(demo_token(request))
        response = JSONResponse({"enabled": False}, headers=NO_CACHE)
        response.delete_cookie(DEMO_COOKIE, httponly=True, samesite="strict", secure=request.url.scheme == "https")
        return response

    return router
