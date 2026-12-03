from fastapi import Request

from ...application.access.service import RateLimited
from .account_router import ACCOUNT_COOKIE
from .errors import RequestError
from starlette.concurrency import run_in_threadpool


async def require_account(request: Request):
    if account := getattr(request.state, "authenticated_account", None):
        return account
    account = await request.app.state.accounts.current(request.cookies.get(ACCOUNT_COOKIE, ""))
    if not account:
        raise RequestError("Davom etish uchun hisobingizga kiring.", 401)
    request.state.authenticated_account=account
    return account


async def authorize_ai(request: Request, route: str):
    account = await require_account(request)
    if not request.app.state.ai_configured:
        raise RequestError("AI xizmatining ulanishi sozlanmagan.", 503)
    limit = {"lesson": 24, "live": 12, "speech": 20, "transcribe": 12}[route]
    store = request.app.state.request_store
    retry = await run_in_threadpool(store.retry_after, {
        f"account-ai:{route}": limit * 8,
        f"account-ai:{route}:{account.id}": limit,
    })
    if retry is not None:
        raise RateLimited(retry)
