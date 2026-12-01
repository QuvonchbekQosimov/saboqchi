from dataclasses import dataclass
from typing import Protocol

ACCOUNT_SESSION_SECONDS = 7 * 24 * 60 * 60


@dataclass(frozen=True)
class Account:
    id: str
    name: str
    email: str


@dataclass(frozen=True)
class AccountCredentials:
    account: Account
    password_hash: str


@dataclass(frozen=True)
class AccountSession:
    account: Account
    token: str


class AccountRepository(Protocol):
    def register(self, credentials: AccountCredentials, token: str, previous: str) -> bool: ...
    def credentials_for(self, email: str) -> AccountCredentials | None: ...
    def open_session(self, account_id: str, token: str, previous: str) -> None: ...
    def account_for(self, token: str) -> Account | None: ...
    def close_session(self, token: str) -> None: ...
