"""AgriBrain — the router at the centre of every conversation, on every channel.

    text → NLU (rules) → tool (API / ML model / database / rules) → localized reply
                ↘ no rule matched → LLM intent fallback → tool, or LLM conversation

AgriBrain owns no agricultural facts. It decides *who* answers and assembles the reply.
"""

import logging
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.assistant import tools
from app.assistant.intents import Intent
from app.assistant.llm import get_llm, parse_json_object
from app.assistant.models import ChatMessage, ChatSession
from app.assistant.nlu import NluResult, understand
from app.assistant.schemas import AssistantReply
from app.core.database import utcnow
from app.core.errors import AppError, ServiceUnavailable
from app.core.observability import Timer, metrics
from app.crop.service import crop_catalog
from app.farmer.context import FarmerContext
from app.language.templates import render

logger = logging.getLogger(__name__)

_HISTORY_TURNS = 6
_ROUTABLE = [i.value for i in Intent if i not in (Intent.GENERAL, Intent.GREETING)]


def _system_prompt(ctx: FarmerContext) -> str:
    place = f"{ctx.location.district}, {ctx.location.state}" if ctx.location else "India"
    crops = ", ".join(sorted({c.crop.slug for c in ctx.active_cycles})) or "unknown"
    return (
        "You are AgriSmart, a patient agricultural assistant for small farmers in India. "
        f"Reply ONLY in {ctx.language.native_name} ({ctx.language.value}), in 2-4 short, simple "
        "sentences suitable for reading aloud. No markdown, no lists, no English jargon. "
        f"The farmer is in {place} and grows: {crops}. "
        "Never state market prices, weather forecasts, scheme eligibility, yields, pesticide "
        "doses or disease diagnoses from memory — say the farmer can ask AgriSmart for those "
        "directly. For anything risky (chemicals, health, money) advise confirming with the "
        "local agriculture officer or Kisan Call Centre 1800-180-1551. If unsure, say so."
    )


class AgriBrain:
    async def handle(
        self, session: AsyncSession, ctx: FarmerContext, text: str, session_id: uuid.UUID | None
    ) -> AssistantReply:
        chat = await self._chat_session(session, ctx, session_id)
        with Timer() as timer:
            intent, result = await self._route(session, ctx, chat, text)
        metrics.inc("assistant_intents", f"{intent.value}:{result.handled_by}")
        metrics.observe_ms("assistant_latency", intent.value, timer.ms)

        chat.last_activity_at = utcnow()
        session.add_all(
            [
                ChatMessage(
                    session_id=chat.id, role="farmer", text=text[:4000], intent=intent.value
                ),
                ChatMessage(
                    session_id=chat.id,
                    role="assistant",
                    text=result.text[:4000],
                    intent=intent.value,
                    handled_by=result.handled_by,
                    latency_ms=timer.ms,
                ),
            ]
        )
        await session.commit()
        return AssistantReply(
            session_id=chat.id,
            intent=intent.value,
            handled_by=result.handled_by,
            language=ctx.language,
            text=result.text,
            data=result.data,
            action=result.action,
        )

    async def greet(self, ctx: FarmerContext) -> str:
        return render("voice.welcome", ctx.language)

    async def _route(
        self, session: AsyncSession, ctx: FarmerContext, chat: ChatSession, text: str
    ) -> tuple[Intent, tools.ToolResult]:
        catalog = await crop_catalog(session)
        nlu = understand(text, ctx.language, catalog)
        if nlu.intent is Intent.GENERAL:
            nlu = await self._llm_classify(text, ctx, nlu)
        if nlu.intent is Intent.GENERAL:
            return nlu.intent, await self._converse(session, ctx, chat, text)

        try:
            return nlu.intent, await tools.TOOLS[nlu.intent](session, ctx, nlu)
        except ServiceUnavailable as exc:
            logger.warning("tool_unavailable", extra={"intent": nlu.intent.value, "code": exc.code})
            return nlu.intent, tools.ToolResult(
                tools.unavailable_text(ctx, exc), handled_by="fallback"
            )
        except AppError as exc:
            logger.info("tool_declined", extra={"intent": nlu.intent.value, "code": exc.code})
            return nlu.intent, tools.ToolResult(
                render("error.generic", ctx.language), handled_by="fallback"
            )

    async def _llm_classify(self, text: str, ctx: FarmerContext, nlu: NluResult) -> NluResult:
        """Rules found nothing: let the LLM map the request onto a tool, if one is configured."""
        llm = get_llm()
        if llm is None:
            return nlu
        prompt = (
            "Classify the farmer's request into exactly one intent from this list: "
            f"{', '.join(_ROUTABLE)}, general. Answer with JSON only: "
            '{"intent": "...", "tomorrow": true|false}'
        )
        try:
            reply = await llm.complete(prompt, [{"role": "user", "content": text}], max_tokens=40)
        except ServiceUnavailable:
            return nlu
        parsed = parse_json_object(reply)
        if parsed.get("intent") in _ROUTABLE:
            nlu.intent = Intent(parsed["intent"])
            nlu.day_offset = 1 if parsed.get("tomorrow") is True else nlu.day_offset
            metrics.inc("assistant_llm_routed", nlu.intent.value)
        return nlu

    async def _converse(
        self, session: AsyncSession, ctx: FarmerContext, chat: ChatSession, text: str
    ) -> tools.ToolResult:
        llm = get_llm()
        if llm is None:
            return tools.ToolResult(render("not_understood", ctx.language), handled_by="fallback")
        history = list(
            await session.scalars(
                select(ChatMessage)
                .where(ChatMessage.session_id == chat.id)
                .order_by(ChatMessage.created_at.desc())
                .limit(_HISTORY_TURNS)
            )
        )[::-1]
        messages = [
            {"role": "assistant" if m.role == "assistant" else "user", "content": m.text}
            for m in history
        ] + [{"role": "user", "content": text}]
        try:
            answer = await llm.complete(_system_prompt(ctx), messages)
        except ServiceUnavailable:
            return tools.ToolResult(render("not_understood", ctx.language), handled_by="fallback")
        return tools.ToolResult(answer, handled_by="llm")

    async def _chat_session(
        self, session: AsyncSession, ctx: FarmerContext, session_id: uuid.UUID | None
    ) -> ChatSession:
        if session_id is not None:
            chat = await session.scalar(
                select(ChatSession).where(
                    ChatSession.id == session_id, ChatSession.farmer_id == ctx.farmer.id
                )
            )
            if chat is not None:
                chat.language = ctx.language
                return chat
        chat = ChatSession(farmer_id=ctx.farmer.id, channel=ctx.channel, language=ctx.language)
        session.add(chat)
        await session.flush()
        return chat


agribrain = AgriBrain()
