from asyncio import to_thread
from hmac import compare_digest

from ...domain.access import AccessRepository

LIMITS = {"access": 8, "lesson": 24, "live": 12, "speech": 20, "transcribe": 12}


class DemoUnavailable(Exception):
    pass


class AccessDenied(Exception):
    pass


class RateLimited(Exception):
    def __init__(self, retry_after: int):
        super().__init__("So‘rovlar soni limitga yetdi. Birozdan keyin qayta urinib ko‘ring.")
        self.retry_after = retry_after


class DemoAccess:
    def __init__(self, repository: AccessRepository, demo_code: str, configured: bool):
        self.repository = repository
        self.demo_code = demo_code
        self.configured = configured

    async def enabled(self, token: str):
        return self.configured and await to_thread(self.repository.session_valid, token)

    async def _limit(self, route: str, token: str = ""):
        limit = LIMITS[route]
        windows = {route: limit}
        if token:
            windows[f"{route}:{self.repository.digest(token)}"] = max(1, limit // 2)
        retry_after = await to_thread(self.repository.retry_after, windows)
        if retry_after is not None:
            raise RateLimited(retry_after)

    async def authorize(self, token: str, route: str):
        if not await self.enabled(token):
            raise AccessDenied("AI xizmatiga ulanish kerak.")
        await self._limit(route, token)

    async def check_login(self):
        if not self.configured:
            raise DemoUnavailable("Gemini demo sozlamalari kiritilmagan.")
        await self._limit("access")

    async def login(self, code: object, previous_token: str):
        if not isinstance(code, str) or not compare_digest(self.demo_code.encode(), code.encode(errors="surrogatepass")):
            raise AccessDenied("Kirish kodi mos kelmadi.")
        await self.logout(previous_token)
        return await to_thread(self.repository.create_session)

    async def logout(self, token: str):
        await to_thread(self.repository.revoke_session, token)
