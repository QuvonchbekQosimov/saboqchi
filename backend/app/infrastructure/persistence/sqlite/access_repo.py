import hashlib
import hmac
import secrets
import sqlite3
import time
from contextlib import closing
from pathlib import Path

from ....domain.access import SESSION_SECONDS


class SqliteAccessRepository:
    def __init__(self, database: Path, session_secret: str):
        self.database = database
        self.session_secret = session_secret.encode()

    def connect(self):
        return closing(sqlite3.connect(self.database, timeout=5))

    def initialize(self):
        self.database.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS sessions (
                    token_hash TEXT PRIMARY KEY,
                    expires INTEGER NOT NULL
                );
                CREATE TABLE IF NOT EXISTS request_windows (
                    route TEXT PRIMARY KEY,
                    count INTEGER NOT NULL,
                    expires INTEGER NOT NULL
                );
            """)

    def digest(self, token: str):
        return hmac.new(self.session_secret, token.encode(), hashlib.sha256).hexdigest()

    def create_session(self):
        token = secrets.token_urlsafe(32)
        now = int(time.time())
        with self.connect() as db, db:
            db.execute("DELETE FROM sessions WHERE expires <= ?", (now,))
            db.execute("INSERT INTO sessions VALUES (?, ?)", (self.digest(token), now + SESSION_SECONDS))
        return token

    def session_valid(self, token: str):
        if not token or len(token) > 128:
            return False
        with self.connect() as db:
            return db.execute(
                "SELECT 1 FROM sessions WHERE token_hash = ? AND expires > ?",
                (self.digest(token), int(time.time())),
            ).fetchone() is not None

    def revoke_session(self, token: str):
        if token and len(token) <= 128:
            with self.connect() as db, db:
                db.execute("DELETE FROM sessions WHERE token_hash = ?", (self.digest(token),))

    def retry_after(self, windows: dict[str, int], window_seconds: int = 60):
        with self.connect() as db, db:
            db.execute("BEGIN IMMEDIATE")
            now = int(time.time())
            db.execute("DELETE FROM request_windows WHERE expires <= ?", (now,))
            for key, limit in windows.items():
                row = db.execute("SELECT count, expires FROM request_windows WHERE route = ?", (key,)).fetchone()
                if row and row[0] >= limit:
                    return row[1] - now
            for key in windows:
                db.execute("""
                    INSERT INTO request_windows VALUES (?, 1, ?)
                    ON CONFLICT(route) DO UPDATE SET count = count + 1
                """, (key, now + window_seconds))
        return None

    def usage(self, key: str):
        with self.connect() as db:
            row = db.execute("SELECT count FROM request_windows WHERE route = ? AND expires > ?", (key, int(time.time()))).fetchone()
            return row[0] if row else 0
