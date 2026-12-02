import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[3]
load_dotenv(ROOT / ".env.local")
load_dotenv(ROOT / ".env")


@dataclass(frozen=True)
class Settings:
    api_key: str
    demo_code: str
    database: Path
    text_model: str
    live_model: str
    transcribe_model: str
    speech_model: str
    voice: str
    practice_model: str = "gemini-3.1-flash-lite"

    @classmethod
    def from_environment(cls):
        return cls(
            api_key=os.getenv("GEMINI_API_KEY", ""),
            demo_code=os.getenv("SABOQCHI_DEMO_CODE", ""),
            database=Path(os.getenv("SABOQCHI_DB_PATH", str(ROOT / ".saboqchi" / "backend.sqlite3"))),
            text_model=os.getenv("GEMINI_TEXT_MODEL") or "gemini-4-hydrogen",
            live_model=os.getenv("GEMINI_LIVE_MODEL") or "gemini-3.8-live",
            transcribe_model=os.getenv("GEMINI_TRANSCRIBE_MODEL") or "gemini-3.5-transcribe",
            speech_model=os.getenv("GEMINI_TTS_MODEL") or "gemini-3.8-flash-tts",
            voice=os.getenv("GEMINI_VOICE") or "Kore",
            practice_model=os.getenv("GEMINI_PRACTICE_MODEL") or "gemini-3.1-flash-lite",
        )

    @property
    def configured(self):
        return bool(self.api_key and self.demo_code)
