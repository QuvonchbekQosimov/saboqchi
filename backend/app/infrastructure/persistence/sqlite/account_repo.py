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
                CREATE TABLE IF NOT EXISTS account_recovery (
                    account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
                    recovery_hash TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS account_plan_requests (
                    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
                    plan TEXT NOT NULL, requested_at INTEGER NOT NULL,
                    PRIMARY KEY (account_id, plan)
                );
                CREATE TABLE IF NOT EXISTS account_email_codes (
                    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
                    purpose TEXT NOT NULL, code_hash TEXT NOT NULL, expires INTEGER NOT NULL,
                    PRIMARY KEY (account_id, purpose)
                );
                CREATE TABLE IF NOT EXISTS verified_account_emails (
                    account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE
                );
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
            row = db.execute("""SELECT a.*, v.account_id AS verified FROM accounts a
                LEFT JOIN verified_account_emails v ON v.account_id=a.id WHERE a.email=?""", (email,)).fetchone()
        if row is not None:
            return AccountCredentials(Account(row["id"], row["name"], row["email"], bool(row["verified"])), row["password_hash"])
        return None

    def open_session(self, account_id: str, password_hash: str, token: str, previous: str):
        with self.connect() as db, db:
            db.execute("BEGIN IMMEDIATE")
            current = db.execute("SELECT password_hash FROM accounts WHERE id = ?", (account_id,)).fetchone()
            if current is None or current["password_hash"] != password_hash:
                return False
            self._insert_session(db, account_id, token, previous)
            return True

    def account_for(self, token: str):
        digest = session_digest(token)
        if digest is None:
            return None
        with self.connect() as db:
            row = db.execute(
                """SELECT a.id, a.name, a.email, v.account_id AS verified FROM account_sessions s
                   JOIN accounts a ON a.id = s.account_id
                   LEFT JOIN verified_account_emails v ON v.account_id=a.id
                   WHERE s.token_hash = ? AND s.expires > ?""",
                (digest, int(time.time())),
            ).fetchone()
        return Account(row["id"], row["name"], row["email"], bool(row["verified"])) if row is not None else None

    def close_session(self, token: str):
        if digest := session_digest(token):
            with self.connect() as db, db:
                db.execute("DELETE FROM account_sessions WHERE token_hash = ?", (digest,))

    def save_recovery(self, account_id: str, code: str):
        with self.connect() as db, db:
            db.execute("INSERT OR REPLACE INTO account_recovery VALUES (?, ?)", (account_id, session_digest(code)))

    def change_password(self, email: str, code: str, password_hash: str):
        with self.connect() as db, db:
            row = db.execute(
                """DELETE FROM account_recovery
                   WHERE account_id = (SELECT id FROM accounts WHERE email = ?) AND recovery_hash = ?
                   RETURNING account_id""",
                (email, session_digest(code)),
            ).fetchone()
            if row is None:
                row = db.execute("""DELETE FROM account_email_codes WHERE purpose='reset'
                    AND account_id=(SELECT id FROM accounts WHERE email=?) AND code_hash=? AND expires>?
                    RETURNING account_id""", (email, session_digest(code), int(time.time()))).fetchone()
                if row is None:
                    return False
            account_id = row["account_id"]
            db.execute("UPDATE accounts SET password_hash = ? WHERE id = ?", (password_hash, account_id))
            self._revoke_after_password_change(db, account_id)
            return True

    @staticmethod
    def _revoke_after_password_change(db, account_id):
        db.execute("DELETE FROM account_sessions WHERE account_id=?", (account_id,))
        db.execute("DELETE FROM account_recovery WHERE account_id=?", (account_id,))
        db.execute("DELETE FROM account_email_codes WHERE account_id=? AND purpose='reset'", (account_id,))

    def update_password(self, account_id, old_hash, new_hash):
        with self.connect() as db, db:
            changed = db.execute("UPDATE accounts SET password_hash=? WHERE id=? AND password_hash=?",
                                 (new_hash, account_id, old_hash)).rowcount == 1
            if changed:
                self._revoke_after_password_change(db, account_id)
            return changed

    def save_email_code(self, account_id, purpose, code):
        with self.connect() as db, db:
            db.execute("DELETE FROM account_email_codes WHERE expires<=?", (int(time.time()),))
            db.execute("INSERT OR REPLACE INTO account_email_codes VALUES (?,?,?,?)",
                       (account_id, purpose, session_digest(code), int(time.time()) + 900))

    def verify_email(self, account_id, code):
        with self.connect() as db, db:
            row = db.execute("""DELETE FROM account_email_codes WHERE account_id=? AND purpose='verify'
                AND code_hash=? AND expires>? RETURNING account_id""",
                (account_id, session_digest(code), int(time.time()))).fetchone()
            if row is None:
                return False
            db.execute("INSERT OR IGNORE INTO verified_account_emails VALUES (?)", (account_id,))
            return True

    def rename(self, account_id, name):
        with self.connect() as db, db:
            db.execute("UPDATE accounts SET name=? WHERE id=?", (name, account_id))

    def dashboard(self, account_id):
        with self.connect() as db:
            plans = db.execute("SELECT plan,requested_at FROM account_plan_requests WHERE account_id=? ORDER BY requested_at DESC",
                               (account_id,)).fetchall()
            sources = []
            if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='practice_share_details'").fetchone():
                sources = db.execute("""SELECT p.id,substr(p.source,1,100) AS preview,d.created
                    FROM practice_share_details d JOIN practice_sources p ON p.id=d.id
                    WHERE d.owner=? ORDER BY d.created DESC LIMIT 30""", (account_id,)).fetchall()
            return {"plans":[dict(plan) for plan in plans], "sources":[dict(source) for source in sources]}

    def delete_account(self, account_id, password_hash):
        with self.connect() as db, db:
            removed = db.execute("DELETE FROM accounts WHERE id=? AND password_hash=?", (account_id, password_hash)).rowcount
            if not removed:
                return False
            tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            if "practice_share_details" in tables:
                db.execute("DELETE FROM practice_sources WHERE id IN (SELECT id FROM practice_share_details WHERE owner=?)", (account_id,))
                db.execute("DELETE FROM practice_share_details WHERE owner=?", (account_id,))
            if "published_lessons" in tables:
                owned = "SELECT id FROM published_lessons WHERE owner=?"
                db.execute("DELETE FROM lesson_ratings WHERE reviewer=? OR lesson IN (" + owned + ")", (account_id, account_id))
                db.execute("DELETE FROM practice_sources WHERE id IN (" + owned + ")", (account_id,))
                db.execute("DELETE FROM archived_lessons WHERE id IN (" + owned + ")", (account_id,))
                for table in ("lesson_categories", "lesson_levels"):
                    if table in tables:
                        db.execute("DELETE FROM " + table + " WHERE lesson IN (" + owned + ")", (account_id,))
                db.execute("DELETE FROM published_lessons WHERE owner=?", (account_id,))
            db.execute("DELETE FROM request_windows WHERE route LIKE ?", ("practice:account:" + account_id + ":%",))
            return True

    def request_plan(self, account_id: str, plan: str):
        with self.connect() as db, db:
            db.execute("INSERT INTO account_plan_requests VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
                       (account_id, plan, int(time.time())))
