from ..ai_provider import AIProvider
from ...domain.policies.evidence_verifier import verify_evidence
from .contracts import LessonRequest


async def process_lesson_turn(provider: AIProvider, request: LessonRequest):
    reply = await provider.lesson(request)
    return verify_evidence(
        reply.model_dump(),
        mode=request.mode,
        action=request.action,
        material=request.material,
        answers=[
            (message.id, message.text)
            for message in request.messages
            if message.role == "user" and message.practiceAnswer
        ],
    )
