from fastapi import FastAPI
from fastapi.responses import JSONResponse

from ...application.access.service import AccessDenied, DemoUnavailable, RateLimited
from ...application.ai_provider import ProviderError

NO_CACHE = {"Cache-Control": "no-store"}


class RequestError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


def register_error_handlers(app: FastAPI):
    @app.exception_handler(RequestError)
    async def request_error(_request, error):
        return JSONResponse({"error": str(error)}, error.status, NO_CACHE)

    @app.exception_handler(AccessDenied)
    async def access_denied(_request, error):
        return JSONResponse({"error": str(error)}, 401, NO_CACHE)

    @app.exception_handler(DemoUnavailable)
    async def demo_unavailable(_request, error):
        return JSONResponse({"error": str(error)}, 503, NO_CACHE)

    @app.exception_handler(RateLimited)
    async def rate_limited(_request, error):
        return JSONResponse({"error": str(error)}, 429, {**NO_CACHE, "Retry-After": str(error.retry_after)})

    @app.exception_handler(ProviderError)
    async def provider_error(_request, error):
        return JSONResponse({"error": str(error)}, 429 if error.rate_limited else 502, NO_CACHE)
