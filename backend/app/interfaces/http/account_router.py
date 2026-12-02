from dataclasses import asdict

from fastapi import APIRouter, BackgroundTasks, Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from ...application.account.contracts import AccountDeletion, EmailCode, EmailDetails, LoginDetails, MIN_PASSWORD_LENGTH, PasswordChange, ProfileDetails, RecoveryDetails, RegistrationDetails
from ...application.account.service import Accounts, DuplicateAccount
from ...domain.account import ACCOUNT_SESSION_SECONDS, AccountSession
from .errors import NO_CACHE, RequestError
from .requests import read_json
from starlette.concurrency import run_in_threadpool

ACCOUNT_COOKIE = "saboqchi_account"


def account_payload(account):
    value = asdict(account)
    if not value["email_verified"]:
        del value["email_verified"]
    return value


def require_same_origin(request: Request):
    # State-changing requests originate from the app's own JavaScript. The API has no cross-origin CORS access.
    if request.headers.get("x-saboqchi-account") != "1" or request.headers.get("sec-fetch-site") not in (None, "same-origin", "none"):
        raise RequestError("Hisob amalini shu sahifadan qayta boshlang.", 403)


def signed_in(session: AccountSession, request: Request, status: int = 200):
    response = JSONResponse({"account": account_payload(session.account)}, status, NO_CACHE)
    response.set_cookie(
        ACCOUNT_COOKIE, session.token, max_age=ACCOUNT_SESSION_SECONDS, httponly=True,
        secure=request.url.scheme == "https", samesite="lax",
    )
    return response


def account_router(accounts: Accounts, mail):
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
        result = {"account": account_payload(account) if account else None}
        if mail.enabled:
            result["emailEnabled"] = True
        return JSONResponse(result, headers=NO_CACHE)

    async def fields(request, contract, message):
        require_same_origin(request)
        body = await read_json(request, 4096, message, message)
        try:
            return contract.model_validate(body)
        except ValidationError as error:
            raise RequestError(message) from error

    def address(request):
        return request.client.host if request.client else "unknown"

    @router.post("/email-recovery")
    async def email_recovery(request: Request, tasks: BackgroundTasks):
        data = await fields(request, EmailDetails, "To‘g‘ri email manzil kiriting.")
        if not mail.enabled:
            raise RequestError("Email orqali tiklash hali sozlanmagan. Zaxira kodingizni ishlating.", 503)
        job = await accounts.email_code("", data.email.lower(), "reset", address(request))
        if job:
            tasks.add_task(mail.send_code, *job)
        return JSONResponse({"ok":True}, headers=NO_CACHE)

    @router.post("/email-verification")
    async def email_verification(request: Request, tasks: BackgroundTasks):
        require_same_origin(request)
        if not mail.enabled:
            raise RequestError("Email jo‘natish xizmati hali sozlanmagan.", 503)
        job = await accounts.email_code(request.cookies.get(ACCOUNT_COOKIE, ""), "", "verify", address(request))
        if job:
            tasks.add_task(mail.send_code, *job)
        return JSONResponse({"ok":True}, headers=NO_CACHE)

    @router.post("/verify-email")
    async def verify_email(request: Request):
        data = await fields(request, EmailCode, "Emailga yuborilgan kodni kiriting.")
        await accounts.verify_email(request.cookies.get(ACCOUNT_COOKIE, ""), data.code, address(request))
        return JSONResponse({"ok":True}, headers=NO_CACHE)

    @router.get("/dashboard")
    async def dashboard(request: Request):
        account = await accounts.current(request.cookies.get(ACCOUNT_COOKIE, ""))
        if not account:
            raise RequestError("Avval hisobingizga kiring.", 401)
        from .material_practice import account_quota
        key, _ = account_quota(account.id)
        data = await run_in_threadpool(accounts.repository.dashboard, account.id)
        used = await run_in_threadpool(request.app.state.request_store.usage, key)
        return JSONResponse({**data, "practiceAi":{"used":used,"limit":100,"enabled":bool(request.app.state.practice_ai)}}, headers=NO_CACHE)

    @router.post("/profile")
    async def profile(request: Request):
        data = await fields(request, ProfileDetails, "1–64 belgili ism kiriting.")
        await accounts.update_name(request.cookies.get(ACCOUNT_COOKIE, ""), data.name)
        return JSONResponse({"ok":True}, headers=NO_CACHE)

    @router.post("/change-password")
    async def change_password(request: Request):
        data = await fields(request, PasswordChange, "Hozirgi parol va kamida 15 belgili yangi parol kiriting.")
        await accounts.update_password(request.cookies.get(ACCOUNT_COOKIE, ""), data, address(request))
        response = JSONResponse({"ok":True}, headers=NO_CACHE)
        response.delete_cookie(ACCOUNT_COOKIE, httponly=True, secure=request.url.scheme == "https", samesite="lax")
        return response

    @router.post("/delete-account")
    async def delete_account(request: Request):
        data = await fields(request, AccountDeletion, "Hisobni o‘chirish uchun hozirgi parolingizni kiriting.")
        await accounts.delete_account(request.cookies.get(ACCOUNT_COOKIE, ""), data.password, address(request))
        response = JSONResponse({"ok":True}, headers=NO_CACHE)
        response.delete_cookie(ACCOUNT_COOKIE, httponly=True, secure=request.url.scheme == "https", samesite="lax")
        return response

    @router.delete("/session")
    async def logout(request: Request):
        require_same_origin(request)
        await accounts.logout(request.cookies.get(ACCOUNT_COOKIE, ""))
        response = JSONResponse({"account": None}, headers=NO_CACHE)
        response.delete_cookie(ACCOUNT_COOKIE, httponly=True, secure=request.url.scheme == "https", samesite="lax")
        return response

    @router.post("/recovery-code")
    async def recovery_code(request: Request):
        require_same_origin(request)
        code = await accounts.recovery_code(request.cookies.get(ACCOUNT_COOKIE, ""), request.client.host if request.client else "unknown")
        return JSONResponse({"code": code}, headers=NO_CACHE)

    @router.post("/reset-password")
    async def reset_password(request: Request):
        require_same_origin(request)
        message = "Email, tiklash kodi va kamida 15 belgili yangi parol kiriting."
        body = await read_json(request, 4096, message, message)
        try:
            details = RecoveryDetails.model_validate(body)
        except ValidationError as error:
            raise RequestError(message) from error
        await accounts.reset_password(details, request.client.host if request.client else "unknown")
        response = JSONResponse({"ok": True}, headers=NO_CACHE)
        response.delete_cookie(ACCOUNT_COOKIE, httponly=True, secure=request.url.scheme == "https", samesite="lax")
        return response

    @router.post("/plan-request")
    async def plan_request(request: Request):
        require_same_origin(request)
        message = "To‘g‘ri tarifni tanlang."
        body = await read_json(request, 1024, message, message)
        plan = body.get("plan") if isinstance(body, dict) else None
        if plan not in ("personal-1", "personal-3", "personal-12", "group"):
            raise RequestError(message)
        if mail.enabled:
            account = await accounts.current(request.cookies.get(ACCOUNT_COOKIE, ""))
            if account and not account.email_verified:
                raise RequestError("Ariza uchun Hisobim sahifasida emailingizni tasdiqlang.", 403)
        await accounts.request_plan(request.cookies.get(ACCOUNT_COOKIE, ""), plan)
        return JSONResponse({"ok": True}, headers=NO_CACHE)

    return router
