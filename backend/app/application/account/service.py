from asyncio import Semaphore, to_thread
from secrets import token_urlsafe
from uuid import uuid4

from ...domain.access import AccessRepository
from ...domain.account import Account, AccountCredentials, AccountRepository, AccountSession
from ..access.service import AccessDenied, RateLimited
from .contracts import LoginDetails, PasswordChange, RecoveryDetails, RegistrationDetails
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
        if not await to_thread(self.repository.open_session, credentials.account.id, credentials.password_hash, token, previous):
            raise AccessDenied("Email yoki parol xato.")
        return AccountSession(credentials.account, token)

    async def current(self, token: str):
        return await to_thread(self.repository.account_for, token)

    async def logout(self, token: str):
        await to_thread(self.repository.close_session, token)

    async def recovery_code(self, token: str, address: str):
        account = await self.current(token)
        if not account:
            raise AccessDenied("Avval hisobingizga kiring.")
        await self._check_limit("recovery-code", address, account.email)
        code = token_urlsafe(32)
        await to_thread(self.repository.save_recovery, account.id, code)
        return code

    async def reset_password(self, data: RecoveryDetails, address: str):
        email = data.email.lower()
        await self._check_limit("reset", address, email)
        async with self.password_workers:
            password_hash = await to_thread(hash_password, data.password)
        if not await to_thread(self.repository.change_password, email, data.code, password_hash):
            raise AccessDenied("Email yoki tiklash kodi xato yoki kod ishlatilgan.")

    async def request_plan(self, token: str, plan: str):
        account = await self.current(token)
        if not account:
            raise AccessDenied("Ariza qoldirish uchun hisobingizga kiring.")
        await to_thread(self.repository.request_plan, account.id, plan)

    async def email_code(self, token: str, email: str, purpose: str, address: str):
        if purpose == "verify":
            account = await self.current(token)
            if not account:
                raise AccessDenied("Avval hisobingizga kiring.")
            await self._check_limit("email-verify", address, account.email)
            if account.email_verified:
                return None
        else:
            await self._check_limit("email-reset", address, email)
            credentials = await to_thread(self.repository.credentials_for, email)
            account = credentials.account if credentials else None
        if account is None:
            return None
        code = token_urlsafe(32)
        await to_thread(self.repository.save_email_code, account.id, purpose, code)
        return account.email, purpose, code

    async def verify_email(self, token: str, code: str, address: str):
        account = await self.current(token)
        if not account:
            raise AccessDenied("Avval hisobingizga kiring.")
        await self._check_limit("verify-email-code", address, account.email)
        if not await to_thread(self.repository.verify_email, account.id, code):
            raise AccessDenied("Email kodi xato, ishlatilgan yoki muddati tugagan.")

    async def update_name(self, token: str, name: str):
        account = await self.current(token)
        if not account:
            raise AccessDenied("Avval hisobingizga kiring.")
        await to_thread(self.repository.rename, account.id, name)

    async def update_password(self, token: str, data: PasswordChange, address: str):
        account = await self.current(token)
        if not account:
            raise AccessDenied("Avval hisobingizga kiring.")
        await self._check_limit("change-password", address, account.email)
        credentials = await to_thread(self.repository.credentials_for, account.email)
        async with self.password_workers:
            valid = await to_thread(verify_password, data.current, credentials.password_hash if credentials else None)
            if not credentials or not valid:
                raise AccessDenied("Hozirgi parol xato.")
            new_hash = await to_thread(hash_password, data.password)
        if not await to_thread(self.repository.update_password, account.id, credentials.password_hash, new_hash):
            raise AccessDenied("Parol o‘zgardi. Yangidan hisobingizga kiring.")

    async def delete_account(self, token: str, password: str, address: str):
        account = await self.current(token)
        if not account:
            raise AccessDenied("Avval hisobingizga kiring.")
        await self._check_limit("delete-account", address, account.email)
        credentials = await to_thread(self.repository.credentials_for, account.email)
        async with self.password_workers:
            valid = await to_thread(verify_password, password, credentials.password_hash if credentials else None)
        if not credentials or credentials.account.id != account.id or not valid:
            raise AccessDenied("Hozirgi parol xato.")
        if not await to_thread(self.repository.delete_account, account.id, credentials.password_hash):
            raise AccessDenied("Hisob o‘zgargan. Yangidan hisobingizga kiring.")
