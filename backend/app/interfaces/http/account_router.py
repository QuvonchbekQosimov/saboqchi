from dataclasses import asdict

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from ...application.account.contracts import LoginDetails, MIN_PASSWORD_LENGTH, RegistrationDetails
from ...application.account.service import Accounts, DuplicateAccount
from ...domain.account import ACCOUNT_SESSION_SECONDS, AccountSession
from .errors import NO_CACHE, RequestError
from .requests import read_json

ACCOUNT_COOKIE = "saboqchi_account"


def require_same_origin(request: Request):
    # State-changing requests originate from the app's own JavaScript. The API has no cross-origin CORS access.
    if request.headers.get("x-saboqchi-account") != "1" or request.headers.get("sec-fetch-site") not in (None, "same-origin", "none"):
        raise RequestError("Hisob amalini shu sahifadan qayta boshlang.", 403)


def signed_in(session: AccountSession, request: Request, status: int = 200):
    response = JSONResponse({"account": asdict(session.account)}, status, NO_CACHE)
    response.set_cookie(
        ACCOUNT_COOKIE, session.token, max_age=ACCOUNT_SESSION_SECONDS, httponly=True,
        secure=request.url.scheme == "https", samesite="lax",
    )
    return response


def account_router(accounts: Accounts):
    router = APIRouter(prefix="/auth")

    @router.post("/register")
    async def register(request: Request):
        require_same_origin(request)
        message = f"Ism, to‘g‘ri email manzil va kamida {MIN_PASSWORD_LENGTH} belgili parol kiriting."
        body = await read_json(request, 4096, "Hisob so‘rovi juda katta.", message)
        try:
            details = RegistrationDetails.model_validate(body)
        except ValidationError as error:
            raise RequestError(message) from error
        try:
            session = await accounts.register(
                details, request.cookies.get(ACCOUNT_COOKIE, ""), request.client.host if request.client else "unknown",
            )
        except DuplicateAccount as error:
            raise RequestError(str(error), 409) from error
        return signed_in(session, request, 201)

    @router.post("/login")
    async def login(request: Request):
        require_same_origin(request)
        message = "Email va parolni tekshiring."
        body = await read_json(request, 4096, "Hisob so‘rovi juda katta.", message)
        try:
            details = LoginDetails.model_validate(body)
        except ValidationError as error:
            raise RequestError(message) from error
        session = await accounts.login(
            details, request.cookies.get(ACCOUNT_COOKIE, ""), request.client.host if request.client else "unknown",
        )
        return signed_in(session, request)

    @router.get("/session")
    async def current(request: Request):
        account = await accounts.current(request.cookies.get(ACCOUNT_COOKIE, ""))
        return JSONResponse({"account": asdict(account) if account else None}, headers=NO_CACHE)

    @router.delete("/session")
    async def logout(request: Request):
        require_same_origin(request)
        await accounts.logout(request.cookies.get(ACCOUNT_COOKIE, ""))
        response = JSONResponse({"account": None}, headers=NO_CACHE)
        response.delete_cookie(ACCOUNT_COOKIE, httponly=True, secure=request.url.scheme == "https", samesite="lax")
        return response

    return router
