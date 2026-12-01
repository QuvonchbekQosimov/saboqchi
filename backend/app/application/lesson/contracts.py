from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Mode = Literal["general", "learn", "defend", "teach"]
Action = Literal["reply", "practice", "explain", "finish", "draw", "review"]
Persona = Literal["curious", "skeptic", "examiner", "summarizer", "visualizer"]


class Payload(BaseModel):
    model_config = ConfigDict(strict=True, allow_inf_nan=False)


class Message(Payload):
    role: Literal["user", "assistant"]
    text: str = Field(max_length=5000)
    id: str = Field(default="", max_length=64)
    practiceAnswer: bool = False


class Board(Payload):
    image: str = Field(max_length=900000)
    elements: str = Field(max_length=6000)


class LessonRequest(Payload):
    mode: Mode
    phase: Literal["lesson", "practice"]
    action: Action
    level: Literal["auto", "beginner", "intermediate", "advanced"]
    persona: Persona | None = None
    practiceFocus: Annotated[str, StringConstraints(strip_whitespace=True, max_length=360)] | None = None
    material: str = Field(max_length=24000)
    messages: list[Message] = Field(max_length=18)
    board: Board


class Shape(Payload):
    kind: Literal["rectangle", "ellipse", "arrow", "text"]
    x: float = Field(ge=0, le=700)
    y: float = Field(ge=0, le=450)
    width: float = Field(ge=30, le=550)
    height: float = Field(ge=20, le=350)
    label: str = Field(max_length=90)


class Observation(Payload):
    concept: str = Field(max_length=100)
    status: Literal["supported", "partial", "unchecked", "contradiction"]
    quote: str = Field(max_length=280)
    reason: str = Field(max_length=380)
    sourceQuote: str = Field(max_length=280)


class Reply(Payload):
    message: str = Field(min_length=1, max_length=5000)
    goals: list[Annotated[str, StringConstraints(max_length=100)]] = Field(max_length=3)
    nextStep: str = Field(max_length=360)
    drawing: list[Shape] = Field(max_length=10)
    observations: list[Observation] = Field(max_length=3)


class SpeechRequest(Payload):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4500)]
