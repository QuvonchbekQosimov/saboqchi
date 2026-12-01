from asyncio import Semaphore, to_thread
from secrets import token_urlsafe
from uuid import uuid4

from ...domain.access import AccessRepository
from ...domain.account import Account, AccountCredentials, AccountRepository, AccountSession
from ..access.service import AccessDenied, RateLimited
from .contracts import LoginDetails, RegistrationDetails
from .passwords import hash_password, verify_password


class DuplicateAccount(Exception):
    pass


class Accounts:
    def __init__(self, repository: AccountRepository, limits: AccessRepository):
        self.repository = repository
        self.limits = limits
        self.password_workers = Semaphore(4)

    async def _check_limit(self, operation: str, address: str, email: str):
        windows = {
            f"account:{operation}:all": 36,
            f"account:{operation}:ip:{self.limits.digest(address)}": 16 if operation == "login" else 6,
            f"account:{operation}:email:{self.limits.digest(email)}": 7,
        }
        retry_after = await to_thread(self.limits.retry_after, windows)
        if retry_after is not None:
            raise RateLimited(retry_after)

    async def register(self, data: RegistrationDetails, previous: str, address: str):
        email = data.email.lower()
        await self._check_limit("register", address, email)
        async with self.password_workers:
            password_hash = await to_thread(hash_password, data.password)
        account = Account(uuid4().hex, data.name, email)
        token = token_urlsafe(32)
        created = await to_thread(self.repository.register, AccountCredentials(account, password_hash), token, previous)
        if not created:
            raise DuplicateAccount("Bu email bilan hisob ochilgan. Kirish sahifasidan foydalaning.")
        return AccountSession(account, token)

    async def login(self, data: LoginDetails, previous: str, address: str):
        email = data.email.lower()
        await self._check_limit("login", address, email)
        credentials = await to_thread(self.repository.credentials_for, email)
        async with self.password_workers:
            valid = await to_thread(verify_password, data.password, credentials.password_hash if credentials else None)
        if not credentials or not valid:
            raise AccessDenied("Email yoki parol xato.")
        token = token_urlsafe(32)
        await to_thread(self.repository.open_session, credentials.account.id, token, previous)
        return AccountSession(credentials.account, token)

    async def current(self, token: str):
        return await to_thread(self.repository.account_for, token)

    async def logout(self, token: str):
        await to_thread(self.repository.close_session, token)
