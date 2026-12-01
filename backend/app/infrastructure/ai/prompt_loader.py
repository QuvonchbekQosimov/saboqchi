from pathlib import Path

PROMPTS = Path(__file__).resolve().parents[3] / "prompts"


def read_prompt(path: Path):
    return path.read_text(encoding="utf-8").strip()


def read_prompts(folder: str):
    return {path.stem: read_prompt(path) for path in (PROMPTS / folder).glob("*.md")}


VOICE_INSTRUCTION = read_prompt(PROMPTS / "base_system.md")
EVIDENCE_RULES = read_prompt(PROMPTS / "evidence.md")
MODE_GUIDANCE = read_prompts("modes")
PERSONA_GUIDANCE = read_prompts("personas")
ACTION_GUIDANCE = read_prompts("actions")
