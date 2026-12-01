import sqlite3
import time
from contextlib import closing
from hashlib import sha256
from pathlib import Path

from ....domain.account import ACCOUNT_SESSION_SECONDS, Account, AccountCredentials


def session_digest(token: str) -> str | None:
    # token_urlsafe(32) produces 43 unpadded ASCII characters.
    if len(token) == 43 and token.isascii():
        return sha256(token.encode("ascii")).hexdigest()
    return None


class SqliteAccountRepository:
    def __init__(self, database: Path):
        self.database = database

    def connect(self):
        db = sqlite3.connect(self.database, timeout=5)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        return closing(db)

    def initialize(self):
        self.database.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS accounts (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS account_sessions (
                    token_hash TEXT PRIMARY KEY NOT NULL,
                    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
                    expires INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS account_sessions_expiry ON account_sessions(expires);
            """)

    def _insert_session(self, db: sqlite3.Connection, account_id: str, token: str, previous: str):
        now = int(time.time())
        db.execute("DELETE FROM account_sessions WHERE expires <= ?", (now,))
        if previous_hash := session_digest(previous):
            db.execute("DELETE FROM account_sessions WHERE token_hash = ?", (previous_hash,))
        db.execute(
            "INSERT INTO account_sessions (token_hash, account_id, expires) VALUES (?, ?, ?)",
            (session_digest(token), account_id, now + ACCOUNT_SESSION_SECONDS),
        )

    def register(self, credentials: AccountCredentials, token: str, previous: str):
        account = credentials.account
        with self.connect() as db, db:
            result = db.execute(
                """INSERT INTO accounts (id, name, email, password_hash) VALUES (?, ?, ?, ?)
                   ON CONFLICT(email) DO NOTHING""",
                (account.id, account.name, account.email, credentials.password_hash),
            )
            if result.rowcount == 0:
                return False
            self._insert_session(db, account.id, token, previous)
            return True

    def credentials_for(self, email: str):
        with self.connect() as db:
            row = db.execute("SELECT id, name, email, password_hash FROM accounts WHERE email = ?", (email,)).fetchone()
        if row is not None:
            return AccountCredentials(Account(row["id"], row["name"], row["email"]), row["password_hash"])
        return None

    def open_session(self, account_id: str, token: str, previous: str):
        with self.connect() as db, db:
            self._insert_session(db, account_id, token, previous)

    def account_for(self, token: str):
        digest = session_digest(token)
        if digest is None:
            return None
        with self.connect() as db:
            row = db.execute(
                """SELECT a.id, a.name, a.email FROM account_sessions s
                   JOIN accounts a ON a.id = s.account_id
                   WHERE s.token_hash = ? AND s.expires > ?""",
                (digest, int(time.time())),
            ).fetchone()
        return Account(**dict(row)) if row is not None else None

    def close_session(self, token: str):
        if digest := session_digest(token):
            with self.connect() as db, db:
                db.execute("DELETE FROM account_sessions WHERE token_hash = ?", (digest,))
