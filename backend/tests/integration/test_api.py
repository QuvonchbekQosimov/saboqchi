import json
import tempfile
import unittest
from pathlib import Path

import httpx
from fastapi.testclient import TestClient
from google import genai

from backend.app.application.lesson.contracts import LessonRequest, Reply
from backend.app.core.config import Settings
from backend.app.infrastructure.ai.gemini import Gemini
from backend.app.interfaces.http.account_router import ACCOUNT_COOKIE
from backend.app.interfaces.http.access_router import DEMO_COOKIE
from backend.app.main import create_app


class FixtureProvider:
    async def lesson(self, request):
        return Reply.model_validate({
            "message": "Sinov javobi",
            "goals": [],
            "nextStep": "",
            "drawing": [],
            "observations": [
                {"concept": "Tezlik", "status": "supported", "quote": "tezlik o‘zgarmaydi",
                 "reason": "Javobdan olindi.", "sourceQuote": ""},
                {"concept": "Masofa", "status": "contradiction", "quote": "tezlik o‘zgarmaydi",
                 "reason": "Manba talab qilinadi.", "sourceQuote": "Manbada mavjud emas"},
            ],
        })

    async def live_token(self):
        return "fixture-token"

    async def transcribe(self, audio, mime):
        return f"{mime}: {len(audio)}"

    async def speak(self, text):
        return text.encode(), "audio/wav"


class ApiTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.settings = Settings("test-only-key", "test-code", Path(directory.name) / "test.sqlite3",
                                 "text", "live", "stt", "tts", "Kore")
        self.client = self.enterContext(TestClient(create_app(self.settings, FixtureProvider())))

    def login(self):
        response = self.client.post("/api/auth/register", headers={"X-Saboqchi-Account":"1"},
                                    json={"name":"Sinov", "email":"qa@example.com", "password":"test account passphrase"})
        self.assertEqual(response.status_code, 201)
        self.assertIn("HttpOnly", response.headers["set-cookie"])
        return self.client.cookies.get(ACCOUNT_COOKIE)

    def test_session_revocation(self):
        self.assertEqual(self.client.get("/api/health").json(), {"status": "ok", "backend": "python"})
        self.assertEqual(self.client.post("/api/speech").status_code, 401)
        self.assertEqual(self.client.get("/api/access").status_code,401)
        token = self.login()
        self.assertTrue(self.client.get("/api/access").json()["enabled"])
        self.assertEqual(self.client.post("/api/access", json={"code":"test-code"}).status_code,200)
        demo_token=self.client.cookies.get(DEMO_COOKIE)
        self.client.delete("/api/auth/session", headers={"X-Saboqchi-Account":"1"})
        self.client.cookies.set(ACCOUNT_COOKIE, token)
        self.client.cookies.set(DEMO_COOKIE, demo_token)
        self.assertEqual(self.client.post("/api/live").status_code, 401)

    def test_limits_and_body(self):
        self.login()
        for _ in range(8):
            self.assertEqual(self.client.post("/api/access", json={"code": "wrong"}).status_code, 401)
        limited = self.client.post("/api/access", json={"code": "test-code"})
        self.assertEqual(limited.status_code, 429)
        self.assertGreater(int(limited.headers["retry-after"]), 0)

    def test_practice_retains_source_search_at_ai_quota(self):
        self.login()
        async def provider(*_args):
            self.fail("Gemini should not be used during its rate limit")

        self.client.app.state.practice_ai = provider
        store = self.client.app.state.request_store
        quota_route = "public:practice-ai:all"
        for _ in range(60):
            self.assertIsNone(store.retry_after({quota_route: 60}))
        response = self.client.post("/api/laboratoriya/ozlashtirish", json={
            "source": "Xlorofill yorug‘lik energiyasini yutadi.",
            "message": "Xlorofill nima qiladi?",
            "use_ai": True,
        })
        self.assertEqual(response.status_code, 200)
        self.assertGreater(int(response.headers["retry-after"]), 0)
        self.assertEqual(response.json()["mode"], "fallback")
        self.assertIn("Xlorofill", response.json()["quotes"][0])

    def test_lesson_and_voice(self):
        self.login()
        self.assertEqual(self.client.post("/api/lesson", content="wrong").status_code, 415)
        self.assertEqual(self.client.post("/api/lesson", json={}).status_code, 400)
        oversized = self.client.post("/api/speech", headers={"Content-Type": "application/json"},
                                     content=iter([b"x" * 12000, b"x" * 11000]))
        self.assertEqual(oversized.status_code, 413)
        lesson = {
            "mode": "learn", "level": "auto", "phase": "practice", "action": "reply", "material": "",
            "messages": [{"role": "user", "text": "Bu misolda tezlik o‘zgarmaydi.", "id": "answer", "practiceAnswer": True}],
            "board": {"image": "", "elements": ""},
        }
        observations = self.client.post("/api/lesson", json=lesson).json()["observations"]
        self.assertEqual(observations[0]["turnId"], "answer")
        self.assertEqual(observations[1]["status"], "unchecked")
        lesson.update(action="finish", messages=[])
        self.assertIn("hali mustaqil javob", self.client.post("/api/lesson", json=lesson).json()["message"])
        self.assertEqual(self.client.post("/api/live").json(), {"token": "fixture-token", "model": "live"})
        stt = self.client.post("/api/transcribe", files={"audio": ("recording.webm", b"fixture", "audio/webm")})
        self.assertEqual(stt.json(), {"text": "audio/webm: 7"})
        tts = self.client.post("/api/speech", json={"text": "Sinov"})
        self.assertEqual(tts.headers["content-type"], "audio/wav")
        self.assertEqual(tts.content, b"Sinov")


class SdkTest(unittest.IsolatedAsyncioTestCase):
    async def test_all_provider_requests_use_the_installed_sdk(self):
        settings = Settings("test-only-key", "test-code", Path("unused.sqlite3"),
                            "test-text", "test-live", "test-stt", "test-tts", "Kore")
        calls = []

        def transport(request):
            body = json.loads(request.content)
            calls.append(body)
            self.assertEqual(request.headers["x-goog-api-key"], "test-only-key")
            if request.url.path.endswith("/auth_tokens"):
                return httpx.Response(200, json={"name": "fixture-token"})
            if body["model"] == settings.speech_model:
                content = {"type": "audio", "mime_type": "audio/wav", "data": "YWJj"}
            elif body["model"] == settings.transcribe_model:
                content = {"type": "text", "text": "Saboq"}
            else:
                reply = {"message": "Saboq", "goals": [], "nextStep": "", "drawing": [], "observations": []}
                content = {"type": "text", "text": json.dumps(reply)}
            return httpx.Response(200, json={
                "status": "completed", "steps": [{"type": "model_output", "content": [content]}],
            })

        class OfflineGemini(Gemini):
            def client(self):
                http_client = httpx.AsyncClient(transport=httpx.MockTransport(transport))
                return genai.Client(api_key=self.settings.api_key, http_options={
                    "api_version": "v1beta", "httpx_async_client": http_client,
                }).aio

        provider = OfflineGemini(settings)
        request = LessonRequest.model_validate({
            "mode": "general", "action": "reply", "phase": "lesson", "level": "auto",
            "material": "", "messages": [], "board": {"image": "", "elements": ""},
        })
        self.assertEqual((await provider.lesson(request)).message, "Saboq")
        self.assertEqual(await provider.speak("Test"), (b"abc", "audio/wav"))
        self.assertEqual(await provider.transcribe(b"abc", "audio/webm"), "Saboq")
        self.assertEqual(await provider.live_token(), "fixture-token")
        self.assertTrue(all(call["store"] is False for call in calls[:3]))
        self.assertEqual(calls[3]["uses"], 1)
