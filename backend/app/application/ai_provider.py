from typing import Protocol

from .lesson.contracts import LessonRequest, Reply


class ProviderError(Exception):
    def __init__(self, message: str, *, rate_limited: bool = False):
        super().__init__(message)
        self.rate_limited = rate_limited


class AIProvider(Protocol):
    async def lesson(self, request: LessonRequest) -> Reply: ...
    async def live_token(self) -> str | None: ...
    async def transcribe(self, audio: bytes, mime: str) -> str: ...
    async def speak(self, text: str) -> tuple[bytes, str] | None: ...
