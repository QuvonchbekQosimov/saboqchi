from asyncio import to_thread
from contextlib import asynccontextmanager

from fastapi import FastAPI

from .application.access.service import DemoAccess
from .application.account.service import Accounts
from .application.ai_provider import AIProvider
from .core.config import Settings
from .infrastructure.ai.gemini import Gemini
from .infrastructure.account_mail import AccountMail
from .infrastructure.persistence.sqlite.access_repo import SqliteAccessRepository
from .infrastructure.persistence.sqlite.account_repo import SqliteAccountRepository
from .interfaces.http.account_router import account_router
from .interfaces.http.errors import register_error_handlers
from .interfaces.http.router import api_router


def create_app(settings: Settings | None = None, provider: AIProvider | None = None):
    settings = settings or Settings.from_environment()
    provider = provider or Gemini(settings)
    store = SqliteAccessRepository(settings.database, f"{settings.api_key}\0{settings.demo_code}")
    access = DemoAccess(store, settings.demo_code, settings.configured)
    account_store = SqliteAccountRepository(settings.database)
    accounts = Accounts(account_store, store)

    @asynccontextmanager
    async def lifespan(_app):
        await to_thread(store.initialize)
        await to_thread(account_store.initialize)
        yield

    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.state.accounts = accounts
    app.state.ai_configured = bool(settings.api_key)
    app.state.practice_database = settings.database
    app.state.practice_ai = getattr(provider, "explain_material", None) if settings.api_key else None
    app.state.request_store = store
    register_error_handlers(app)
    app.include_router(api_router(access, provider, settings.live_model))
    mail = AccountMail()
    app.state.email_enabled = mail.enabled
    app.include_router(account_router(accounts, mail), prefix="/api")
    return app


app = create_app()
