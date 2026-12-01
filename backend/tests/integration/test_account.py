import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

from fastapi.testclient import TestClient

from backend.app.core.config import Settings
from backend.app.interfaces.http.account_router import ACCOUNT_COOKIE
from backend.app.main import create_app

WRITE_HEADERS = {"X-Saboqchi-Account": "1"}
REGISTRATION = {
    "name": "  Sinov o‘quvchi  ",
    "email": "Learner@EXAMPLE.COM",
    "password": "demo passphrase for tests",
}


class AccountApiTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.database = Path(directory.name) / "accounts.sqlite3"
        settings = Settings("", "", self.database, "text", "live", "stt", "tts", "Kore")
        self.client = self.enterContext(TestClient(create_app(settings), base_url="https://testserver"))

    def register(self):
        return self.client.post("/api/auth/register", json=REGISTRATION, headers=WRITE_HEADERS)

    def test_account_session_can_be_restored_revoked_and_replaced(self):
        registration = self.register()
        self.assertEqual(registration.status_code, 201)
        account = registration.json()["account"]
        self.assertEqual(account, {"id": account["id"], "name": "Sinov o‘quvchi", "email": "learner@example.com"})
        cookie = registration.headers["set-cookie"]
        self.assertIn("HttpOnly", cookie)
        self.assertIn("SameSite=lax", cookie)
        self.assertIn("Secure", cookie)
        self.assertEqual(registration.headers["cache-control"], "no-store")
        original_token = self.client.cookies.get(ACCOUNT_COOKIE)
        with closing(sqlite3.connect(self.database)) as db:
            password_hash = db.execute("SELECT password_hash FROM accounts").fetchone()[0]
            session_hash = db.execute("SELECT token_hash FROM account_sessions").fetchone()[0]
        self.assertTrue(password_hash.startswith("scrypt-v1$"))
        self.assertNotIn(REGISTRATION["password"], password_hash)
        self.assertNotEqual(session_hash, original_token)
        self.assertEqual(self.client.get("/api/auth/session").json(), {"account": account})
        self.assertEqual(self.client.post("/api/live").status_code, 401)

        self.assertEqual(self.client.delete("/api/auth/session", headers=WRITE_HEADERS).status_code, 200)
        self.assertEqual(
            self.client.get("/api/auth/session", headers={"Cookie": f"{ACCOUNT_COOKIE}={original_token}"}).json(),
            {"account": None},
        )
        login = self.client.post("/api/auth/login", json={
            "email": "LEARNER@example.com", "password": REGISTRATION["password"],
        }, headers=WRITE_HEADERS)
        self.assertEqual(login.json(), {"account": account})
        self.assertNotEqual(self.client.cookies.get(ACCOUNT_COOKIE), original_token)

    def test_account_writes_require_same_origin_and_valid_credentials(self):
        self.assertEqual(self.client.post("/api/auth/register", json=REGISTRATION).status_code, 403)
        cross_site = {**WRITE_HEADERS, "Sec-Fetch-Site": "cross-site"}
        self.assertEqual(self.client.post("/api/auth/register", json=REGISTRATION, headers=cross_site).status_code, 403)
        self.assertEqual(self.client.post(
            "/api/auth/register", json={**REGISTRATION, "password": "too short"}, headers=WRITE_HEADERS,
        ).status_code, 400)
        self.assertEqual(self.register().status_code, 201)
        self.assertEqual(self.register().status_code, 409)
        self.assertEqual(self.client.delete("/api/auth/session", headers=cross_site).status_code, 403)
        failures = []
        for email in ("learner@example.com", "other@example.com"):
            result = self.client.post("/api/auth/login", json={
                "email": email, "password": "wrong passphrase",
            }, headers=WRITE_HEADERS)
            self.assertEqual(result.status_code, 401)
            failures.append(result.json())
        self.assertEqual(failures[0], failures[1])
